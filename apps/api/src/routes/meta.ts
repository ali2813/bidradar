import {
  CERTIFICATION_LABELS,
  CERTIFICATIONS,
  CONSTRUCTION_NAICS,
  US_STATES,
  SET_ASIDE_REQUIREMENT,
} from '@bidradar/core';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';

export async function metaRoutes(app: FastifyInstance, { db }: AppDeps) {
  app.get('/api/health', async (_req, reply) => {
    try {
      await db.execute(sql`select 1`);
      return { ok: true, db: 'up' };
    } catch {
      return reply.code(503).send({ ok: false, db: 'down' });
    }
  });

  /** Reference data for the UI's form controls. Public. */
  app.get('/api/meta', async () => ({
    naics: Object.entries(CONSTRUCTION_NAICS).map(([code, label]) => ({ code, label })),
    states: Object.entries(US_STATES).map(([code, name]) => ({ code, name })),
    certifications: CERTIFICATIONS.map((code) => ({ code, label: CERTIFICATION_LABELS[code] })),
    setAsideCodes: Object.keys(SET_ASIDE_REQUIREMENT),
  }));
}
