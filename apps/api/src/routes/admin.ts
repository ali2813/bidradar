import { runIngestCycle, schema } from '@bidradar/core';
import { desc } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { requireUser } from '../auth.ts';
import type { AppDeps } from '../app.ts';

export async function adminRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db } = deps;
  const adminOnly = requireUser(db, 'admin');

  app.get('/api/admin/ingest-runs', { preHandler: adminOnly }, async () => {
    const runs = await db
      .select()
      .from(schema.ingestRuns)
      .orderBy(desc(schema.ingestRuns.startedAt))
      .limit(50);
    return {
      items: runs.map((r) => ({
        ...r,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt?.toISOString() ?? null,
      })),
    };
  });

  app.post('/api/admin/ingest', { preHandler: adminOnly }, async (req) => {
    const result = await runIngestCycle({ ...deps.ingest, log: req.log });
    return result;
  });
}
