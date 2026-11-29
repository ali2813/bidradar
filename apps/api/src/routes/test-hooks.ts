import { randomUUID } from 'node:crypto';
import { CERTIFICATIONS, runIngestCycle, schema } from '@bidradar/core';
import { hash } from 'bcryptjs';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppDeps } from '../app.ts';
import { BCRYPT_ROUNDS } from './auth.ts';

const CreateUser = z.object({
  email: z.email().optional(),
  password: z.string().min(8).default('Passw0rd!Test'),
  role: z.enum(['user', 'admin']).default('user'),
  profile: z
    .object({
      companyName: z.string().default('Test Contractor LLC'),
      naicsCodes: z.array(z.string()).default([]),
      states: z.array(z.string()).default([]),
      certifications: z.array(z.enum(CERTIFICATIONS)).default([]),
      alertsEnabled: z.boolean().default(false),
      alertMinScore: z.number().int().min(0).max(100).default(50),
    })
    .default({
      companyName: 'Test Contractor LLC',
      naicsCodes: [],
      states: [],
      certifications: [],
      alertsEnabled: false,
      alertMinScore: 50,
    }),
});

/**
 * Test-only endpoints, registered only when TEST_HOOKS=true (never in production;
 * loadConfig refuses that combination). They make tests fast and independent:
 * reset state, run an ingest on demand, create users without clicking through UI.
 */
export async function testHookRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db } = deps;

  app.post('/api/test/reset', async () => {
    await db.execute(
      sql`TRUNCATE alert_log, saved_opportunities, sessions, profiles, users, opportunities, ingest_runs CASCADE`,
    );
    return { ok: true };
  });

  app.post('/api/test/ingest', async (req) => runIngestCycle({ ...deps.ingest, log: req.log }));

  app.post('/api/test/users', async (req, reply) => {
    const input = CreateUser.parse(req.body ?? {});
    const email = (input.email ?? `user-${randomUUID()}@test.bidradar.local`).toLowerCase();
    const [user] = await db
      .insert(schema.users)
      .values({ email, passwordHash: await hash(input.password, BCRYPT_ROUNDS), role: input.role })
      .returning({ id: schema.users.id, email: schema.users.email, role: schema.users.role });
    if (!user) throw new Error('user insert failed');
    await db.insert(schema.profiles).values({ userId: user.id, ...input.profile });
    return reply.code(201).send({ ...user, password: input.password });
  });
}
