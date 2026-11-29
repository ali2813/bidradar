import { schema, type ScoringProfile } from '@bidradar/core';
import { and, desc, eq, gt, ilike, isNull, or, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from '../auth.ts';
import type { AppDeps } from '../app.ts';
import { serializeOpportunity } from '../serialize.ts';

const ListQuery = z.object({
  q: z.string().trim().max(200).optional(),
  naics: z
    .string()
    .regex(/^\d{2,6}$/)
    .optional(),
  state: z.string().length(2).toUpperCase().optional(),
  /** "open" = full and open (no set-aside); otherwise a SAM set-aside code. */
  setAside: z.string().max(20).optional(),
  matchesOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  includeClosed: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['score', 'deadline', 'posted']).default('score'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

const IdParams = z.object({ id: z.uuid({ message: 'Invalid opportunity id' }) });

export async function opportunityRoutes(app: FastifyInstance, { db }: AppDeps) {
  const auth = requireUser(db);

  async function loadProfile(userId: string): Promise<ScoringProfile> {
    const p = await db.query.profiles.findFirst({ where: eq(schema.profiles.userId, userId) });
    return p ?? { naicsCodes: [], states: [], certifications: [] };
  }

  async function savedIds(userId: string): Promise<Set<string>> {
    const rows = await db
      .select({ id: schema.savedOpportunities.opportunityId })
      .from(schema.savedOpportunities)
      .where(eq(schema.savedOpportunities.userId, userId));
    return new Set(rows.map((r) => r.id));
  }

  app.get('/api/opportunities', { preHandler: auth }, async (req) => {
    const query = ListQuery.parse(req.query);
    const now = new Date();
    const filters: SQL[] = [eq(schema.opportunities.active, true)];
    if (query.q) {
      const like = `%${query.q}%`;
      filters.push(
        or(
          ilike(schema.opportunities.title, like),
          ilike(schema.opportunities.solicitationNumber, like),
        )!,
      );
    }
    if (query.naics) filters.push(ilike(schema.opportunities.naicsCode, `${query.naics}%`));
    if (query.state) filters.push(eq(schema.opportunities.placeState, query.state));
    if (query.setAside === 'open') filters.push(isNull(schema.opportunities.setAsideCode));
    else if (query.setAside) filters.push(eq(schema.opportunities.setAsideCode, query.setAside));
    if (!query.includeClosed) {
      filters.push(
        or(
          isNull(schema.opportunities.responseDeadline),
          gt(schema.opportunities.responseDeadline, now),
        )!,
      );
    }

    const rows = await db
      .select()
      .from(schema.opportunities)
      .where(and(...filters))
      .orderBy(desc(schema.opportunities.postedDate));

    const [profile, saved] = await Promise.all([loadProfile(req.user!.id), savedIds(req.user!.id)]);
    let items = rows.map((o) => serializeOpportunity(o, profile, { saved: saved.has(o.id), now }));
    if (query.matchesOnly) items = items.filter((i) => i.fit.eligible && i.fit.score > 0);

    // Scores depend on the user's profile, so sorting happens after scoring.
    // Fine for thousands of rows; see docs/adr/0004 for when to move this into SQL.
    const deadlineMs = (d: string | null) => (d ? Date.parse(d) : Number.POSITIVE_INFINITY);
    if (query.sort === 'score') {
      items.sort(
        (a, b) =>
          b.fit.score - a.fit.score ||
          deadlineMs(a.responseDeadline) - deadlineMs(b.responseDeadline),
      );
    } else if (query.sort === 'deadline') {
      items.sort((a, b) => deadlineMs(a.responseDeadline) - deadlineMs(b.responseDeadline));
    }

    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    return {
      items: items.slice(start, start + query.pageSize),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  });

  app.get('/api/opportunities/:id', { preHandler: auth }, async (req, reply) => {
    const { id } = IdParams.parse(req.params);
    const opp = await db.query.opportunities.findFirst({ where: eq(schema.opportunities.id, id) });
    if (!opp) return reply.code(404).send({ error: 'not_found', message: 'Opportunity not found' });
    const [profile, saved] = await Promise.all([loadProfile(req.user!.id), savedIds(req.user!.id)]);
    return serializeOpportunity(opp, profile, { saved: saved.has(opp.id) });
  });

  app.put('/api/opportunities/:id/save', { preHandler: auth }, async (req, reply) => {
    const { id } = IdParams.parse(req.params);
    const opp = await db.query.opportunities.findFirst({ where: eq(schema.opportunities.id, id) });
    if (!opp) return reply.code(404).send({ error: 'not_found', message: 'Opportunity not found' });
    await db
      .insert(schema.savedOpportunities)
      .values({ userId: req.user!.id, opportunityId: id })
      .onConflictDoNothing();
    return reply.code(204).send();
  });

  app.delete('/api/opportunities/:id/save', { preHandler: auth }, async (req, reply) => {
    const { id } = IdParams.parse(req.params);
    await db
      .delete(schema.savedOpportunities)
      .where(
        and(
          eq(schema.savedOpportunities.userId, req.user!.id),
          eq(schema.savedOpportunities.opportunityId, id),
        ),
      );
    return reply.code(204).send();
  });

  app.get('/api/saved', { preHandler: auth }, async (req) => {
    const rows = await db
      .select({ opp: schema.opportunities })
      .from(schema.savedOpportunities)
      .innerJoin(
        schema.opportunities,
        eq(schema.opportunities.id, schema.savedOpportunities.opportunityId),
      )
      .where(eq(schema.savedOpportunities.userId, req.user!.id))
      .orderBy(desc(schema.savedOpportunities.createdAt));
    const profile = await loadProfile(req.user!.id);
    return { items: rows.map((r) => serializeOpportunity(r.opp, profile, { saved: true })) };
  });
}
