import { eq, sql } from 'drizzle-orm';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import { ingestRuns, opportunities, type NewOpportunity } from './db/schema.ts';
import { isConstructionNaics } from './domain/naics.ts';
import { consoleLogger, type Logger } from './logger.ts';
import { SamRateLimitError, type SamClient } from './sam/client.ts';
import type { SamOpportunity } from './sam/types.ts';

export interface IngestDeps {
  db: Db;
  sam: SamClient;
  config: Pick<Config, 'INGEST_LOOKBACK_DAYS' | 'INGEST_PAGE_SIZE' | 'INGEST_MAX_PAGES'>;
  now?: () => Date;
  log?: Logger;
}

export interface IngestResult {
  runId: string;
  status: 'success' | 'rate_limited' | 'failed';
  fetched: number;
  created: number;
  updated: number;
  newOpportunityIds: string[];
  error?: string;
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function emptyToNull(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

/** SAM.gov record → our row. Pure function, unit tested. */
export function normalizeOpportunity(o: SamOpportunity): NewOpportunity {
  const setAside = emptyToNull(o.typeOfSetAside);
  return {
    noticeId: o.noticeId,
    title: o.title.trim(),
    solicitationNumber: emptyToNull(o.solicitationNumber),
    agency: emptyToNull(o.fullParentPathName),
    noticeType: emptyToNull(o.type),
    setAsideCode: setAside === 'NONE' ? null : setAside,
    setAsideDescription: emptyToNull(o.typeOfSetAsideDescription),
    naicsCode: emptyToNull(o.naicsCode),
    postedDate: parseDate(o.postedDate),
    responseDeadline: parseDate(o.responseDeadLine),
    placeCity: emptyToNull(o.placeOfPerformance?.city?.name),
    placeState: emptyToNull(o.placeOfPerformance?.state?.code),
    uiLink: emptyToNull(o.uiLink),
    active: (o.active ?? 'Yes') === 'Yes',
    raw: o,
  };
}

/**
 * Pulls recently posted notices from SAM.gov, keeps construction ones and
 * upserts them by noticeId (so re-running is safe). Every run is recorded in
 * ingest_runs. A 429 stops the run early but keeps what was already saved.
 */
export async function runIngest(deps: IngestDeps): Promise<IngestResult> {
  const { db, sam, config } = deps;
  const now = deps.now?.() ?? new Date();
  const log = deps.log ?? consoleLogger;

  const [run] = await db.insert(ingestRuns).values({ status: 'running' }).returning();
  if (!run) throw new Error('could not create ingest run');

  const postedFrom = new Date(now.getTime() - config.INGEST_LOOKBACK_DAYS * 86_400_000);
  const result: IngestResult = {
    runId: run.id,
    status: 'success',
    fetched: 0,
    created: 0,
    updated: 0,
    newOpportunityIds: [],
  };

  try {
    for (let page = 0; page < config.INGEST_MAX_PAGES; page++) {
      const res = await sam.search({
        postedFrom,
        postedTo: now,
        limit: config.INGEST_PAGE_SIZE,
        page,
      });
      result.fetched += res.opportunitiesData.length;

      const rows = res.opportunitiesData
        .filter((o) => isConstructionNaics(o.naicsCode))
        .map(normalizeOpportunity);
      for (const row of rows) {
        const [saved] = await db
          .insert(opportunities)
          .values(row)
          .onConflictDoUpdate({
            target: opportunities.noticeId,
            set: { ...row, updatedAt: sql`now()` },
          })
          .returning({ id: opportunities.id, inserted: sql<boolean>`(xmax = 0)` });
        if (!saved) continue;
        if (saved.inserted) {
          result.created++;
          result.newOpportunityIds.push(saved.id);
        } else {
          result.updated++;
        }
      }

      // Stop on a short page or once every record has been seen.
      const seen = page * config.INGEST_PAGE_SIZE + res.opportunitiesData.length;
      if (res.opportunitiesData.length < config.INGEST_PAGE_SIZE || seen >= res.totalRecords) break;
    }
  } catch (err) {
    if (err instanceof SamRateLimitError) {
      result.status = 'rate_limited';
      result.error = err.message;
      log.warn({ runId: run.id }, 'ingest stopped: SAM.gov rate limit');
    } else {
      result.status = 'failed';
      result.error = err instanceof Error ? err.message : String(err);
      log.error({ runId: run.id, err: result.error }, 'ingest failed');
    }
  }

  await db
    .update(ingestRuns)
    .set({
      status: result.status,
      finishedAt: sql`now()`,
      fetched: result.fetched,
      created: result.created,
      updated: result.updated,
      error: result.error ?? null,
    })
    .where(eq(ingestRuns.id, run.id));

  log.info(
    {
      runId: run.id,
      status: result.status,
      fetched: result.fetched,
      created: result.created,
      updated: result.updated,
    },
    'ingest finished',
  );
  return result;
}
