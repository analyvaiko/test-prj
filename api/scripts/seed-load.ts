import { eq } from 'drizzle-orm';
import { hashPassword } from '../src/auth/session';
import { db, pool } from '../src/db/client';
import { dependencies, tasks, users } from '../src/db/schema';

// Load user with 1,000 tasks (700 active, 300 inactive) and a chain of links, for the performance check (FR-020, T054).
const email = 'load@example.com';
const TOTAL = 1000;
const ACTIVE = 700;

await db.delete(users).where(eq(users.email, email)); // cascades to tasks and dependencies
const [user] = await db
  .insert(users)
  .values({ email, passwordHash: await hashPassword('load-test-password') })
  .returning({ id: users.id });

const activeStatuses = ['ToDo', 'InProgress', 'Blocked'] as const;
const inactiveStatuses = ['Done', 'Cancelled'] as const;
const rows = Array.from({ length: TOTAL }, (_, i) => {
  const isActiveRow = i < ACTIVE;
  return {
    userId: user.id,
    subject: `Load task ${i + 1}`,
    status: isActiveRow
      ? activeStatuses[i % activeStatuses.length]
      : inactiveStatuses[i % inactiveStatuses.length],
    notes: null,
    position: isActiveRow ? i : null,
  };
});
const inserted = await db.insert(tasks).values(rows).returning({ id: tasks.id, position: tasks.position });

// Chain of links through the first 100 active tasks, in ranking order, so the seeded order is valid.
const byPosition = inserted.filter((t) => t.position !== null).sort((a, b) => a.position! - b.position!);
const links = Array.from({ length: 99 }, (_, i) => ({
  userId: user.id,
  predecessorId: byPosition[i].id,
  followerId: byPosition[i + 1].id,
}));
await db.insert(dependencies).values(links);

console.log(`load user ${email}: ${TOTAL} tasks (${ACTIVE} active), ${links.length} links`);
await pool.end();
