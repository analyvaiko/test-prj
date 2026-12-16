import { and, count, eq, inArray, or } from 'drizzle-orm';
import { ACTIVE_STATUSES, type Status } from '../../../shared/schemas';
import type { Tx } from '../db/client';
import { dependencies, tasks } from '../db/schema';
import { AppError } from '../errors';
import { isActive } from '../domain/status';
import { activeIds, writeOrder } from './rankingService';
import { findOwnedTask } from './ownership';

const activeList = [...ACTIVE_STATUSES];

/** New tasks go to the bottom of the active ranking, status ToDo (R2). */
export async function createTask(tx: Tx, userId: string, body: { subject: string; notes?: string }) {
  const subject = body.subject.trim();
  if (!subject) throw new AppError('SUBJECT_REQUIRED', 'A subject is required');

  const [{ n }] = await tx
    .select({ n: count() })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), inArray(tasks.status, activeList)));

  await tx.insert(tasks).values({
    userId,
    subject,
    notes: body.notes ?? null,
    status: 'ToDo',
    position: n,
  });
}

/** Subject and notes. Neither changes ranking, so no version bump (R8). */
export async function updateFields(
  tx: Tx,
  userId: string,
  taskId: string,
  body: { subject?: string; notes?: string | null },
): Promise<void> {
  await findOwnedTask(tx, userId, taskId);
  const set: { subject?: string; notes?: string | null; updatedAt: Date } = { updatedAt: new Date() };

  if (body.subject !== undefined) {
    const subject = body.subject.trim();
    if (!subject) throw new AppError('SUBJECT_REQUIRED', 'A subject is required');
    set.subject = subject;
  }
  if (body.notes !== undefined) set.notes = body.notes;

  await tx.update(tasks).set(set).where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));
}

/** Status change with the panel move (R3). Done is refused while a predecessor is active (FR-021). */
export async function setStatus(tx: Tx, userId: string, taskId: string, status: Status): Promise<void> {
  const task = await findOwnedTask(tx, userId, taskId);
  if (task.status === status) return;

  if (status === 'Done') {
    const predecessors = await tx
      .select({ subject: tasks.subject, status: tasks.status })
      .from(dependencies)
      .innerJoin(tasks, eq(tasks.id, dependencies.predecessorId))
      .where(and(eq(dependencies.userId, userId), eq(dependencies.followerId, taskId)));
    const open = predecessors.filter((p) => isActive(p.status)).map((p) => p.subject);
    if (open.length > 0) {
      throw new AppError(
        'PREDECESSOR_ACTIVE',
        `Cannot mark as Done while predecessor task(s) are still active: ${open.join(', ')}`,
        { predecessors: open },
      );
    }
  }

  const nowActive = isActive(status);
  if (nowActive && !isActive(task.status)) {
    // Reactivated: bottom of the active ranking.
    const [{ n }] = await tx
      .select({ n: count() })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), inArray(tasks.status, activeList)));
    await tx
      .update(tasks)
      .set({ status, position: n, updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
    return;
  }

  if (!nowActive && isActive(task.status)) {
    // Deactivated: leaves the ranking; the rest close the gap.
    await tx
      .update(tasks)
      .set({ status, position: null, updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
    await writeOrder(tx, userId, await activeIds(tx, userId));
    return;
  }

  await tx.update(tasks).set({ status, updatedAt: new Date() }).where(eq(tasks.id, taskId));
}

/** Deletes a task only when it has no links (FR-019), then closes the ranking gap (R7). */
export async function deleteTask(tx: Tx, userId: string, taskId: string): Promise<void> {
  const task = await findOwnedTask(tx, userId, taskId);

  const [{ n }] = await tx
    .select({ n: count() })
    .from(dependencies)
    .where(
      and(
        eq(dependencies.userId, userId),
        or(eq(dependencies.predecessorId, taskId), eq(dependencies.followerId, taskId)),
      ),
    );
  if (n > 0) {
    throw new AppError('TASK_HAS_LINKS', 'Remove this task’s links before deleting it');
  }

  await tx.delete(tasks).where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));
  if (isActive(task.status)) await writeOrder(tx, userId, await activeIds(tx, userId));
}
