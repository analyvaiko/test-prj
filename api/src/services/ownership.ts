import { and, eq } from 'drizzle-orm';
import type { Tx } from '../db/client';
import { tasks } from '../db/schema';
import { AppError } from '../errors';

export async function findOwnedTask(tx: Tx, userId: string, taskId: string) {
  const [task] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));
  // Same code for another user's task, so existence is not revealed (FR-017).
  if (!task) throw new AppError('NOT_FOUND', 'Task not found');
  return task;
}
