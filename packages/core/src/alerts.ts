import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from './db/client.ts';
import {
  alertLog,
  ingestRuns,
  opportunities,
  profiles,
  users,
  type Opportunity,
} from './db/schema.ts';
import { scoreOpportunity } from './domain/scoring.ts';
import { formatAgency, formatDeadlineET } from './format.ts';
import { consoleLogger, type Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { runIngest, type IngestDeps, type IngestResult } from './ingest.ts';

interface Match {
  opp: Opportunity;
  score: number;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function buildAlertEmail(matches: Match[], appUrl: string) {
  const n = matches.length;
  const subject = `BidRadar: ${n} new bid${n === 1 ? '' : 's'} match${n === 1 ? 'es' : ''} your profile`;
  const lines = matches.map(
    ({ opp, score }) =>
      `- [${score}] ${opp.title}\n  ${formatAgency(opp.agency)} · due ${formatDeadlineET(opp.responseDeadline)}\n  ${appUrl}/opportunities/${opp.id}`,
  );
  const text = `New construction bids matching your profile:\n\n${lines.join('\n\n')}\n\nManage alerts: ${appUrl}/profile\n`;
  const items = matches
    .map(
      ({ opp, score }) =>
        `<li><strong>${score}</strong> · <a href="${appUrl}/opportunities/${opp.id}">${escapeHtml(opp.title)}</a><br>` +
        `${escapeHtml(formatAgency(opp.agency))} · due ${escapeHtml(formatDeadlineET(opp.responseDeadline))}</li>`,
    )
    .join('');
  const html = `<p>New construction bids matching your profile:</p><ul>${items}</ul><p><a href="${appUrl}/profile">Manage alerts</a></p>`;
  return { subject, text, html };
}

export interface AlertDeps {
  db: Db;
  mailer: Mailer;
  appUrl: string;
  now?: () => Date;
  log?: Logger;
}

/** Emails each user one digest of new, open, eligible opportunities at or above their threshold. */
export async function sendAlerts(deps: AlertDeps, opportunityIds: string[]): Promise<number> {
  if (opportunityIds.length === 0) return 0;
  const { db, mailer, appUrl } = deps;
  const now = deps.now?.() ?? new Date();
  const log = deps.log ?? consoleLogger;

  const opps = await db
    .select()
    .from(opportunities)
    .where(and(inArray(opportunities.id, opportunityIds), eq(opportunities.active, true)));
  if (opps.length === 0) return 0;

  const recipients = await db
    .select({ userId: users.id, email: users.email, profile: profiles })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(profiles.alertsEnabled, true));

  let sent = 0;
  for (const r of recipients) {
    const alreadySent = new Set(
      (
        await db
          .select({ id: alertLog.opportunityId })
          .from(alertLog)
          .where(
            and(eq(alertLog.userId, r.userId), inArray(alertLog.opportunityId, opportunityIds)),
          )
      ).map((row) => row.id),
    );

    const matches: Match[] = opps
      .filter((opp) => !alreadySent.has(opp.id))
      .map((opp) => ({ opp, fit: scoreOpportunity(opp, r.profile, now) }))
      .filter(({ fit }) => fit.eligible && !fit.closed && fit.score >= r.profile.alertMinScore)
      .map(({ opp, fit }) => ({ opp, score: fit.score }))
      .sort((a, b) => b.score - a.score);

    if (matches.length === 0) continue;
    try {
      await mailer.send({ to: r.email, ...buildAlertEmail(matches, appUrl) });
      await db
        .insert(alertLog)
        .values(matches.map((m) => ({ userId: r.userId, opportunityId: m.opp.id })))
        .onConflictDoNothing();
      sent++;
    } catch (err) {
      log.error(
        { userId: r.userId, err: err instanceof Error ? err.message : String(err) },
        'alert email failed',
      );
    }
  }
  return sent;
}

/** Ingest, then alert on whatever was new. Used by the worker and the test hook. */
export async function runIngestCycle(
  deps: IngestDeps & Omit<AlertDeps, 'db'>,
): Promise<IngestResult & { alertsSent: number }> {
  const result = await runIngest(deps);
  const alertsSent = await sendAlerts(deps, result.newOpportunityIds);
  if (alertsSent > 0) {
    await deps.db.update(ingestRuns).set({ alertsSent }).where(eq(ingestRuns.id, result.runId));
  }
  return { ...result, alertsSent };
}
