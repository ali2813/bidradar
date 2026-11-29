import { createHash, randomBytes } from 'node:crypto';
import { schema, type Config, type Db } from '@bidradar/core';
import { and, eq, gt } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';

export const SESSION_COOKIE = 'br_session';

export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(db: Db, config: Config, userId: string, reply: FastifyReply) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.SESSION_TTL_HOURS * 3_600_000);
  await db.insert(schema.sessions).values({ id: hashToken(token), userId, expiresAt });
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.COOKIE_SECURE,
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession(db: Db, req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[SESSION_COOKIE];
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  reply.clearCookie(SESSION_COOKIE, { path: '/' });
}

export async function loadUser(db: Db, req: FastifyRequest): Promise<AuthUser | undefined> {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return undefined;
  const [row] = await db
    .select({ id: schema.users.id, email: schema.users.email, role: schema.users.role })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  return row;
}

/** preHandler factory: 401 when not signed in, 403 when the role is wrong. */
export function requireUser(db: Db, role?: 'admin') {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const user = await loadUser(db, req);
    if (!user) return reply.code(401).send({ error: 'unauthorized', message: 'Sign in required' });
    if (role && user.role !== role) {
      return reply.code(403).send({ error: 'forbidden', message: 'Admins only' });
    }
    req.user = user;
  };
}
