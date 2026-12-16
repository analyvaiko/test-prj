import { eq } from 'drizzle-orm';
import { hashPassword } from '../src/auth/session';
import { db, pool } from '../src/db/client';
import { users } from '../src/db/schema';

// Development user for local sign-in. Account creation is out of scope for this feature (spec Assumptions).
const email = (process.env.SEED_EMAIL ?? 'dev@example.com').trim().toLowerCase();
const password = process.env.SEED_PASSWORD ?? 'dev-password-change-me';

const [existing] = await db.select().from(users).where(eq(users.email, email));
if (existing) {
  console.log(`development user already exists: ${email}`);
} else {
  await db.insert(users).values({ email, passwordHash: await hashPassword(password) });
  console.log(`created development user: ${email} (password from SEED_PASSWORD or the default)`);
}
await pool.end();
