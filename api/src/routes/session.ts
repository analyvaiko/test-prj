import type { FastifyPluginAsync } from 'fastify';
import { eq } from 'drizzle-orm';
import { SignInBody } from '../../../shared/schemas';
import { hashToken, newToken, SESSION_TTL_MS, verifyPassword } from '../auth/session';
import { db } from '../db/client';
import { sessions, users } from '../db/schema';
import { AppError } from '../errors';

// Failed sign-ins per email: after MAX_FAILURES within WINDOW_MS, sign-in is refused (T056).
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; first: number }>();

function isLocked(key: string): boolean {
  const f = failures.get(key);
  return !!f && Date.now() - f.first < WINDOW_MS && f.count >= MAX_FAILURES;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const f = failures.get(key);
  if (!f || now - f.first >= WINDOW_MS) failures.set(key, { count: 1, first: now });
  else f.count += 1;
}

export const sessionRoutes: FastifyPluginAsync = async (app) => {
  app.post('/api/session', async (req, reply) => {
    const { email, password } = SignInBody.parse(req.body);
    if (isLocked(email)) {
      throw new AppError('RATE_LIMITED', 'Too many failed sign-in attempts. Try again in 15 minutes.');
    }

    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      recordFailure(email);
      throw new AppError('UNAUTHENTICATED', 'Invalid email or password');
    }
    failures.delete(email);

    const token = newToken();
    await db.insert(sessions).values({
      id: hashToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });
    reply.setCookie('session', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_TTL_MS / 1000,
    });
    return reply.code(204).send();
  });

  app.delete('/api/session', async (req, reply) => {
    const token = req.cookies.session;
    if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
    reply.clearCookie('session', { path: '/' });
    return reply.code(204).send();
  });
};
