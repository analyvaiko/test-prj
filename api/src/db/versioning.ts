import { eq, sql } from 'drizzle-orm';
import type { TaskList } from '../../../shared/schemas';
import { AppError } from '../errors';
import { loadTaskList } from '../services/taskList';
import type { Db, Tx } from './client';
import { users } from './schema';

/**
 * Runs one list-changing mutation (R8, FR-018).
 * Locks the user row, rejects the change when If-Match is stale, applies it, bumps list_version,
 * and returns the new list. All in one transaction.
 */
export async function withListChange(
  db: Db,
  userId: string,
  ifMatch: number,
  mutate: (tx: Tx) => Promise<void>,
): Promise<TaskList> {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ version: users.listVersion })
      .from(users)
      .where(eq(users.id, userId))
      .for('update');

    if (user.version !== ifMatch) {
      throw new AppError(
        'STALE_VIEW',
        'The task list changed in another tab or device. The current order is shown.',
        await loadTaskList(tx, userId),
      );
    }

    await mutate(tx);
    await tx
      .update(users)
      .set({ listVersion: sql`${users.listVersion} + 1` })
      .where(eq(users.id, userId));

    return loadTaskList(tx, userId);
  });
}
