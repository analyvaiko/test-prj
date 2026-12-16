import { z } from 'zod';

// Shared by api/ and web/. Source of truth: specs/001-task-tracking-ranking/data-model.md and contracts/openapi.yaml.

export const STATUSES = ['ToDo', 'InProgress', 'Blocked', 'Done', 'Cancelled'] as const;
export const ACTIVE_STATUSES = ['ToDo', 'InProgress', 'Blocked'] as const;
export const StatusSchema = z.enum(STATUSES);
export type Status = z.infer<typeof StatusSchema>;

export const SUBJECT_MAX = 200; // data-model.md: Task.subject
export const NOTES_MAX = 10000; // data-model.md: Task.notes

export const ERROR_CODES = [
  'SUBJECT_REQUIRED',
  'SELF_LINK',
  'DUPLICATE_LINK',
  'DEPENDENCY_CYCLE',
  'ORDER_CONTRADICTS',
  'PREDECESSOR_ACTIVE',
  'TASK_HAS_LINKS',
  'TASK_INACTIVE',
  'STALE_VIEW',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'RATE_LIMITED',
  'INVALID_REQUEST',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const TaskSchema = z.object({
  id: z.string().uuid(),
  subject: z.string().min(1).max(SUBJECT_MAX),
  status: StatusSchema,
  notes: z.string().max(NOTES_MAX).nullable(),
  position: z.number().int().min(0).nullable(),
});
export type Task = z.infer<typeof TaskSchema>;

export const DependencySchema = z.object({
  id: z.string().uuid(),
  predecessorId: z.string().uuid(),
  followerId: z.string().uuid(),
});
export type Dependency = z.infer<typeof DependencySchema>;

export const TaskListSchema = z.object({
  version: z.number().int().min(0),
  active: z.array(TaskSchema),
  inactive: z.array(TaskSchema),
  dependencies: z.array(DependencySchema),
});
export type TaskList = z.infer<typeof TaskListSchema>;

export const ErrorSchema = z.object({
  code: z.enum(ERROR_CODES),
  message: z.string(),
  details: z.unknown().optional(),
});

// Request bodies
export const SignInBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
export const CreateTaskBody = z.object({
  subject: z.string().trim().max(SUBJECT_MAX),
  notes: z.string().max(NOTES_MAX).optional(),
});
export const PatchTaskBody = z.object({
  subject: z.string().trim().max(SUBJECT_MAX).optional(),
  notes: z.string().max(NOTES_MAX).nullable().optional(),
  status: StatusSchema.optional(),
});
export const MoveBody = z.object({ targetPosition: z.number().int().min(0) });
export const CreateDependencyBody = z.object({
  predecessorId: z.string().uuid(),
  followerId: z.string().uuid(),
});
