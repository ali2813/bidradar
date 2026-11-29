import { schema } from '@bidradar/core';
import { compare, hash } from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createSession, destroySession, loadUser } from '../auth.ts';
import type { AppDeps } from '../app.ts';

const Credentials = z.object({
  email: z
    .email({ message: 'Enter a valid email address' })
    .transform((e) => e.trim().toLowerCase()),
  password: z.string().min(8, { message: 'Password must be at least 8 characters' }).max(200),
});

export const BCRYPT_ROUNDS = 10;

export async function authRoutes(app: FastifyInstance, { db, config }: AppDeps) {
  app.post('/api/auth/register', async (req, reply) => {
    const { email, password } = Credentials.parse(req.body);
    const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    if (existing) {
      return reply
        .code(409)
        .send({ error: 'email_taken', message: 'An account with that email already exists' });
    }
    const [user] = await db
      .insert(schema.users)
      .values({ email, passwordHash: await hash(password, BCRYPT_ROUNDS) })
      .returning({ id: schema.users.id, email: schema.users.email, role: schema.users.role });
    if (!user) throw new Error('user insert failed');
    await db.insert(schema.profiles).values({ userId: user.id });
    await createSession(db, config, user.id, reply);
    return reply.code(201).send({ user });
  });

  app.post('/api/auth/login', async (req, reply) => {
    const { email, password } = Credentials.parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    // Same message whether the email exists or not: don't leak which accounts exist.
    if (!user || !(await compare(password, user.passwordHash))) {
      return reply
        .code(401)
        .send({ error: 'invalid_credentials', message: 'Invalid email or password' });
    }
    await createSession(db, config, user.id, reply);
    return { user: { id: user.id, email: user.email, role: user.role } };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    await destroySession(db, req, reply);
    return reply.code(204).send();
  });

  app.get('/api/auth/me', async (req, reply) => {
    const user = await loadUser(db, req);
    if (!user) return reply.code(401).send({ error: 'unauthorized', message: 'Sign in required' });
    return { user };
  });
}
