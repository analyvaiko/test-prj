import { eq } from 'drizzle-orm';
import type { Task, TaskList } from '../../../shared/schemas';
import type { Tx } from '../db/client';
import { dependencies, tasks, users } from '../db/schema';
import { isActive } from '../domain/status';

/** Loads both panels, the ordering, the links and the current list version (contract: GET /tasks). */
export async function loadTaskList(tx: Tx, userId: string): Promise<TaskList> {
  const [user] = await tx
    .select({ version: users.listVersion })
    .from(users)
    .where(eq(users.id, userId));
  const rows = await tx.select().from(tasks).where(eq(tasks.userId, userId));
  const links = await tx
    .select({
      id: dependencies.id,
      predecessorId: dependencies.predecessorId,
      followerId: dependencies.followerId,
    })
    .from(dependencies)
    .where(eq(dependencies.userId, userId));

  const toTask = (r: (typeof rows)[number]): Task => ({
    id: r.id,
    subject: r.subject,
    status: r.status,
    notes: r.notes,
    position: r.position,
  });

  const active = rows
    .filter((r) => isActive(r.status))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map(toTask);
  const inactive = rows
    .filter((r) => !isActive(r.status))
    .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime())
    .map(toTask);

  return { version: user.version, active, inactive, dependencies: links };
}
