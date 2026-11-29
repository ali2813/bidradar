import { CERTIFICATIONS, isConstructionNaics, isUsState, schema } from '@bidradar/core';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from '../auth.ts';
import type { AppDeps } from '../app.ts';

export const ProfileInput = z.object({
  companyName: z.string().trim().max(200).default(''),
  naicsCodes: z
    .array(
      z
        .string()
        .regex(/^\d{6}$/, { message: 'NAICS codes are 6 digits' })
        .refine(isConstructionNaics, {
          message: 'Only construction NAICS codes (23xxxx) are supported',
        }),
    )
    .max(20)
    .transform((codes) => [...new Set(codes)]),
  states: z
    .array(
      z
        .string()
        .transform((s) => s.toUpperCase())
        .refine(isUsState, { message: 'Unknown state code' }),
    )
    .max(60)
    .transform((s) => [...new Set(s)]),
  certifications: z.array(z.enum(CERTIFICATIONS)).transform((c) => [...new Set(c)]),
  alertsEnabled: z.boolean(),
  alertMinScore: z.number().int().min(0).max(100),
});

export function toProfileDto(p: schema.Profile) {
  return {
    companyName: p.companyName,
    naicsCodes: p.naicsCodes,
    states: p.states,
    certifications: p.certifications,
    alertsEnabled: p.alertsEnabled,
    alertMinScore: p.alertMinScore,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function profileRoutes(app: FastifyInstance, { db }: AppDeps) {
  const auth = requireUser(db);

  app.get('/api/profile', { preHandler: auth }, async (req) => {
    const profile = await db.query.profiles.findFirst({
      where: eq(schema.profiles.userId, req.user!.id),
    });
    if (!profile) throw new Error('profile missing');
    return toProfileDto(profile);
  });

  app.put('/api/profile', { preHandler: auth }, async (req) => {
    const input = ProfileInput.parse(req.body);
    const [profile] = await db
      .update(schema.profiles)
      .set({ ...input, updatedAt: sql`now()` })
      .where(eq(schema.profiles.userId, req.user!.id))
      .returning();
    if (!profile) throw new Error('profile missing');
    return toProfileDto(profile);
  });
}
