import type { FastifyReply, FastifyRequest } from 'fastify';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/client';
import { sessions } from '../db/schema';
import { AppError } from '../errors';
import { hashToken } from './session';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
  }
}

/** Resolves the session cookie to a user. Every task query is scoped by this id (FR-017). */
export async function requireUser(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const token = req.cookies.session;
  if (!token) throw new AppError('UNAUTHENTICATED', 'Sign in required');

  const [session] = await db
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())));
  if (!session) throw new AppError('UNAUTHENTICATED', 'Sign in required');

  req.userId = session.userId;
}
