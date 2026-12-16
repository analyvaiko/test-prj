import { and, eq } from 'drizzle-orm';
import type { Tx } from '../db/client';
import { dependencies } from '../db/schema';
import { AppError } from '../errors';
import { contradictsOrder, wouldCycle } from '../domain/dependencies';
import { isActive } from '../domain/status';
import { activeIds } from './rankingService';
import { findOwnedTask } from './ownership';

export async function createLink(
  tx: Tx,
  userId: string,
  predecessorId: string,
  followerId: string,
): Promise<void> {
  if (predecessorId === followerId) {
    throw new AppError('SELF_LINK', 'A task cannot depend on itself');
  }

  const predecessor = await findOwnedTask(tx, userId, predecessorId);
  const follower = await findOwnedTask(tx, userId, followerId);

  const links = await tx
    .select({ predecessorId: dependencies.predecessorId, followerId: dependencies.followerId })
    .from(dependencies)
    .where(eq(dependencies.userId, userId));

  if (links.some((l) => l.predecessorId === predecessorId && l.followerId === followerId)) {
    throw new AppError('DUPLICATE_LINK', 'These tasks are already linked');
  }
  if (wouldCycle(links, predecessorId, followerId)) {
    throw new AppError('DEPENDENCY_CYCLE', 'This link would create a cycle of dependencies');
  }

  if (isActive(predecessor.status) && isActive(follower.status)) {
    const order = await activeIds(tx, userId);
    const position = new Map(order.map((id, i) => [id, i]));
    if (contradictsOrder(position, predecessorId, followerId)) {
      throw new AppError(
        'ORDER_CONTRADICTS',
        'The predecessor is ranked below this task. Reorder the tasks first.',
      );
    }
  }

  await tx.insert(dependencies).values({ userId, predecessorId, followerId });
}

export async function removeLink(tx: Tx, userId: string, dependencyId: string): Promise<void> {
  const [link] = await tx
    .select({ id: dependencies.id })
    .from(dependencies)
    .where(and(eq(dependencies.id, dependencyId), eq(dependencies.userId, userId)));
  if (!link) throw new AppError('NOT_FOUND', 'Link not found');
  await tx.delete(dependencies).where(eq(dependencies.id, dependencyId));
}
