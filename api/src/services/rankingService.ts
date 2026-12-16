import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { ACTIVE_STATUSES } from '../../../shared/schemas';
import type { Tx } from '../db/client';
import { dependencies, tasks } from '../db/schema';
import { AppError } from '../errors';
import { moveInOrder } from '../domain/ranking';
import { isActive } from '../domain/status';
import { findOwnedTask } from './ownership';

/** Active task ids, top to bottom. */
export async function activeIds(tx: Tx, userId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), inArray(tasks.status, [...ACTIVE_STATUSES])))
    .orderBy(asc(tasks.position));
  return rows.map((r) => r.id);
}

/** Writes positions 0..n-1 for the given order in one statement (R1). Deferred unique constraint allows the shuffle. */
export async function writeOrder(tx: Tx, userId: string, order: string[]): Promise<void> {
  if (order.length === 0) return;
  const rows = order.map((id, pos) => ({ id, pos }));
  await tx.execute(sql`
    update tasks set position = v.pos, updated_at = now()
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as v(id uuid, pos int)
    where tasks.id = v.id and tasks.user_id = ${userId}
  `);
}

/** Moves an active task to a target position, clamped to its active predecessors and followers (R4). */
export async function moveTask(tx: Tx, userId: string, taskId: string, target: number): Promise<void> {
  const task = await findOwnedTask(tx, userId, taskId);
  if (!isActive(task.status)) {
    throw new AppError('TASK_INACTIVE', 'Only active tasks can be ranked');
  }

  const order = await activeIds(tx, userId);
  const active = new Set(order);
  const links = await tx
    .select({ predecessorId: dependencies.predecessorId, followerId: dependencies.followerId })
    .from(dependencies)
    .where(
      and(
        eq(dependencies.userId, userId),
        or(eq(dependencies.predecessorId, taskId), eq(dependencies.followerId, taskId)),
      ),
    );

  const predecessors = links
    .filter((l) => l.followerId === taskId)
    .map((l) => l.predecessorId)
    .filter((id) => active.has(id));
  const followers = links
    .filter((l) => l.predecessorId === taskId)
    .map((l) => l.followerId)
    .filter((id) => active.has(id));

  await writeOrder(tx, userId, moveInOrder(order, taskId, target, predecessors, followers));
}
