import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { STATUSES, NOTES_MAX, SUBJECT_MAX } from '../../../shared/schemas';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  listVersion: integer('list_version').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    status: text('status', { enum: STATUSES }).notNull().default('ToDo'),
    notes: text('notes'),
    position: integer('position'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Lets dependencies reference (user_id, id) so links cannot cross users.
    unique('tasks_user_id_id_key').on(t.userId, t.id),
    check('tasks_subject_len', sql`char_length(${t.subject}) between 1 and ${sql.raw(String(SUBJECT_MAX))}`),
    check('tasks_notes_len', sql`${t.notes} is null or char_length(${t.notes}) <= ${sql.raw(String(NOTES_MAX))}`),
    index('tasks_user_status_idx').on(t.userId, t.status),
  ],
);

export const dependencies = pgTable(
  'dependencies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    predecessorId: uuid('predecessor_id').notNull(),
    followerId: uuid('follower_id').notNull(),
  },
  (t) => [
    foreignKey({
      name: 'dependencies_predecessor_fk',
      columns: [t.userId, t.predecessorId],
      foreignColumns: [tasks.userId, tasks.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'dependencies_follower_fk',
      columns: [t.userId, t.followerId],
      foreignColumns: [tasks.userId, tasks.id],
    }).onDelete('cascade'),
    unique('dependencies_pair_key').on(t.predecessorId, t.followerId),
    check('dependencies_no_self_link', sql`${t.predecessorId} <> ${t.followerId}`),
  ],
);

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), // sha256 of the cookie token; the raw token is never stored
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});
