# Tasks: Task Tracking with Linkage and Ranking

**Input**: Design documents from `specs/001-task-tracking-ranking/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/openapi.yaml, quickstart.md

**Tests**: Not generated. The spec does not request tests or a TDD approach. Validation uses the manual scenarios in quickstart.md (Polish phase). Add test tasks later if requested.

**Organization**: Tasks are grouped by user story so each story can be implemented and checked independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2, US3 map to the user stories in spec.md
- Field constraints cite `data-model.md` as `Entity.field`. Each constrained field is cited in at least one implementing task.

## Path Conventions

Web application layout from plan.md: `api/` (backend), `web/` (frontend), `shared/` (schemas used by both), `e2e/` (end-to-end tests, not used in this list).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project scaffolding and tooling

- [X] T001 Create root `package.json` with npm workspaces `api` and `web`, and scripts `dev`, `db:migrate`, `db:seed` at `package.json`
- [X] T002 Create shared TypeScript base config at `tsconfig.base.json`, with `api/tsconfig.json` and `web/tsconfig.json` extending it
- [X] T003 [P] Create local PostgreSQL 16 service definition at `docker-compose.yml`
- [X] T004 [P] Configure ESLint and Prettier at `eslint.config.js` and `.prettierrc`
- [X] T005 [P] Create `api/package.json` with dependencies Fastify, Zod, Drizzle ORM, Drizzle Kit, argon2, and the `pg` driver
- [X] T006 [P] Create `web/package.json` with dependencies React, Vite, `@dnd-kit/core`, `@dnd-kit/sortable`, and create `web/vite.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before any user story. Includes the ranking and status rules shared by all stories, the concurrency guard, sign-in, and per-user isolation.

**CRITICAL**: No user story work can begin until this phase is complete.

- [X] T007 [P] Create shared Zod schemas for `Status`, `Task`, `Dependency`, `TaskList`, and error codes in `shared/schemas.ts` (constraints per `data-model.md: Task.subject`, `Task.status`, `Task.notes`; error codes per `contracts/openapi.yaml` Error schema)
- [X] T008 Define Drizzle tables in `api/src/db/schema.ts`: `User` (`data-model.md: User.email` unique and lower-cased; `User.password_hash`; `User.list_version` default 0), `Task` (`data-model.md: Task.subject`, `Task.status` default ToDo, `Task.notes` nullable, `Task.position` nullable, `Task.user_id`), `Dependency` (`data-model.md: Dependency.predecessor_id`, `Dependency.follower_id`, `Dependency.user_id`), and `Session` (`data-model.md: Session.expires_at`)
- [X] T009 Generate the initial migration with Drizzle Kit in `api/src/db/migrations/0001_init.sql`, and add database constraints: `Task.subject` length 1 to 200, `Task.notes` length up to 10,000, `Dependency` self-link check (`predecessor_id <> follower_id`), unique pair on `(predecessor_id, follower_id)`, composite foreign keys on `(user_id, task_id)` so links stay within one user, and a deferrable unique index on `(user_id, position)` per `data-model.md: Task.position`
- [X] T010 Create the database client and transaction helper in `api/src/db/client.ts`
- [X] T011 [P] Implement the ranking rules as pure functions in `api/src/domain/ranking.ts`: contiguous active positions (`data-model.md` R1, `Task.position`), move clamping to `[lo, hi]` (R4), and renumbering helper
- [X] T012 [P] Implement active/inactive classification in `api/src/domain/status.ts`: ToDo, InProgress, Blocked are active; Done, Cancelled are inactive (`data-model.md: Task.status`, derived rule)
- [X] T013 [P] Implement password hashing and session tokens in `api/src/auth/session.ts`: argon2id for `User.password_hash`, random session token stored hashed, expiry per `data-model.md: Session.expires_at`
- [X] T014 Implement the list-version guard in `api/src/db/versioning.ts`: lock the User row (`FOR UPDATE`), compare the `If-Match` value with `User.list_version` (`data-model.md: User.list_version`), return `STALE_VIEW` on mismatch, otherwise increment the version (`data-model.md` R8)
- [X] T015 [P] Implement the error model in `api/src/errors.ts` with the codes from `contracts/openapi.yaml` (`SUBJECT_REQUIRED`, `SELF_LINK`, `DUPLICATE_LINK`, `DEPENDENCY_CYCLE`, `ORDER_CONTRADICTS`, `PREDECESSOR_ACTIVE`, `TASK_HAS_LINKS`, `STALE_VIEW`, `NOT_FOUND`) and their HTTP statuses
- [X] T016 Create Fastify bootstrap in `api/src/app.ts` and `api/src/server.ts`: JSON body validation via Zod, cookie handling, and mapping of errors from `api/src/errors.ts` to the contract's error shape
- [X] T017 Implement `POST /session` and `DELETE /session` in `api/src/routes/session.ts` per `contracts/openapi.yaml` (uses `api/src/auth/session.ts`)
- [X] T018 Implement the auth guard in `api/src/auth/guard.ts`: resolve the session cookie to a user and scope every query by `Task.user_id` so users only see their own tasks (FR-017, `data-model.md: Task.user_id`)
- [X] T019 Create the development seed script `api/scripts/seed-user.ts` that creates one user with `User.email` (lower-cased) and a hashed `User.password_hash` for `npm run db:seed`
- [X] T020 [P] Create the web app shell in `web/src/main.tsx` and `web/src/App.tsx` with a signed-out state (sign-in) and a signed-in state (tasks page)
- [X] T021 [P] Create the typed API client in `web/src/api/client.ts`: sends the session cookie, attaches `If-Match` on list-changing requests, and parses `TaskList` and `Error` from `shared/schemas.ts`
- [X] T022 Create the sign-in page in `web/src/pages/SignIn.tsx` with email and password fields, using the client from `web/src/api/client.ts` and `POST /session`

**Checkpoint**: Foundation ready. Sign-in works, per-user isolation is in place, and the ranking and status rules are available to all stories.

---

## Phase 3: User Story 1 - Create a task and track its status (Priority: P1) MVP

**Goal**: A user creates tasks on the left (active) panel, sees each as `[Subject] - [Status]`, adds notes, changes status, sees inactive tasks on the right panel in strikethrough, and deletes tasks.

**Independent Test**: Sign in, create "Write report", confirm `Write report - ToDo` on the left, set Done, confirm it moves right with strikethrough, delete a task with no links (spec User Story 1 and FR-019 without links).

### Implementation for User Story 1

- [X] T023 [US1] Implement `GET /tasks` in `api/src/routes/tasks.ts`: returns `TaskList` with `version`, active tasks ordered by `Task.position`, and inactive tasks (FR-010; `contracts/openapi.yaml` `/tasks` GET)
- [X] T024 [US1] Implement `createTask` in `api/src/services/taskService.ts`: trims and validates `Task.subject` (1 to 200 characters, else `SUBJECT_REQUIRED`), sets `Task.status` to ToDo, places the task at the bottom of the active ranking per `Task.position` (R2), and bumps the version via `api/src/db/versioning.ts`
- [X] T025 [US1] Implement `POST /tasks` in `api/src/routes/tasks.ts` calling `createTask` (`contracts/openapi.yaml` `/tasks` POST, `If-Match` required)
- [X] T026 [US1] Implement subject and notes updates in `api/src/services/taskService.ts`: `Task.subject` with the same validation as T024, `Task.notes` up to 10,000 characters (`data-model.md: Task.notes`). Notes-only edits do not bump the version (R8)
- [X] T027 [US1] Implement `PATCH /tasks/{taskId}` in `api/src/routes/tasks.ts` for subject, notes, and status, calling the services in `api/src/services/taskService.ts` (`contracts/openapi.yaml` `/tasks/{taskId}` PATCH)
- [X] T028 [US1] Implement status changes in `api/src/services/taskService.ts`: `Task.status` values from `data-model.md: Task.status`; moving to Done or Cancelled removes the task from the ranking and compacts `Task.position` for the rest (R3); moving to an active status places it at the bottom (R3)
- [X] T029 [US1] Implement `deleteTask` in `api/src/services/taskService.ts`: refuses with `TASK_HAS_LINKS` when the task has any `Dependency.predecessor_id` or `Dependency.follower_id` row (FR-019), otherwise removes the task and compacts `Task.position` (R7)
- [X] T030 [US1] Implement `DELETE /tasks/{taskId}` in `api/src/routes/tasks.ts` (`If-Match` required; `contracts/openapi.yaml` `/tasks/{taskId}` DELETE)
- [X] T031 [P] [US1] Implement the task list hook in `web/src/hooks/useTasks.ts`: loads `TaskList`, keeps `version`, and applies mutation responses from `web/src/api/client.ts`
- [X] T032 [P] [US1] Implement `TaskLine` in `web/src/components/TaskLine.tsx` rendering `[Subject] - [Status]` (FR-004), with strikethrough when the task is inactive (FR-008; `Task.status` from `shared/schemas.ts`)
- [X] T033 [US1] Implement `TaskPanel` in `web/src/components/TaskPanel.tsx` for the active (left) and inactive (right) panels (FR-006), rendering each task with `TaskLine` from `web/src/components/TaskLine.tsx`
- [X] T034 [P] [US1] Implement `CreateTaskForm` in `web/src/components/CreateTaskForm.tsx`: client-side check of `Task.subject` (1 to 200 characters after trimming) with the `SUBJECT_REQUIRED` message (FR-001)
- [X] T035 [P] [US1] Implement `TaskEditor` in `web/src/components/TaskEditor.tsx` for `Task.notes` (up to 10,000 characters, `data-model.md: Task.notes`) and `Task.status` selection (FR-003, FR-005)
- [X] T036 [US1] Implement the tasks page in `web/src/pages/TasksPage.tsx`: two panels from `web/src/components/TaskPanel.tsx`, create form from `web/src/components/CreateTaskForm.tsx`, editor from `web/src/components/TaskEditor.tsx`, data from `web/src/hooks/useTasks.ts`

**Checkpoint**: User Story 1 works end to end. This is the MVP.

---

## Phase 4: User Story 2 - Rank active tasks by moving them (Priority: P2)

**Goal**: The user reorders active tasks by mouse drag or keyboard, the order survives reload, and a stale view is rejected with a notice.

**Independent Test**: Create tasks A, B, C. Drag C above A and confirm C, A, B. Reload and confirm the same order. Move with keyboard only and confirm the same result (spec User Story 2).

### Implementation for User Story 2

- [X] T037 [US2] Implement `moveTask` in `api/src/services/rankingService.ts`: clamps the requested `targetPosition` to `[lo, hi]` using `api/src/domain/ranking.ts` (R4), renumbers the affected `Task.position` values in one transaction (R1), and bumps the version through `api/src/db/versioning.ts` (R8)
- [X] T038 [US2] Implement `POST /tasks/{taskId}/move` in `api/src/routes/tasks.ts` (`contracts/openapi.yaml` `/tasks/{taskId}/move`); returns 422 for inactive tasks and the clamped result otherwise
- [X] T039 [US2] Implement pointer drag in `web/src/components/SortableTaskList.tsx` with the pointer sensor from `@dnd-kit/core`, sending the drop index to `web/src/api/client.ts` as `targetPosition` (FR-009)
- [X] T040 [US2] Add the keyboard sensor and screen-reader announcements to `web/src/components/SortableTaskList.tsx`: Space to pick up, arrow keys to move, Space to drop (FR-022)
- [X] T041 [US2] Handle `STALE_VIEW` in `web/src/hooks/useTasks.ts`: show a notice that the list changed, reload the current `TaskList`, and discard the stale move (FR-018)
- [X] T042 [US2] Use `web/src/components/SortableTaskList.tsx` for the active list inside `web/src/components/TaskPanel.tsx` (left panel only; the inactive panel is not sortable)

**Checkpoint**: User Stories 1 and 2 work independently. Ranking persists across reload.

---

## Phase 5: User Story 3 - Link tasks with predecessor and follower dependencies (Priority: P3)

**Goal**: The user links predecessor and follower tasks. Ranking respects active links, invalid links are refused with a reason, and a task with active predecessors cannot be marked Done.

**Independent Test**: With A above B, set A as predecessor of B. Drag B above A and confirm B stops directly below A (spec User Story 3).

### Implementation for User Story 3

- [X] T043 [P] [US3] Implement link checks in `api/src/domain/dependencies.ts`: self-link, duplicate pair, cycle detection by depth-first search from the follower (R5, FR-014), and order contradiction between active tasks using `Task.position` (R5, FR-015)
- [X] T044 [US3] Implement `createLink` and `removeLink` in `api/src/services/dependencyService.ts`: uses `api/src/domain/dependencies.ts`, enforces the same `Dependency.user_id` for both tasks (FR-017), and bumps the version (R8)
- [X] T045 [US3] Implement `POST /dependencies` and `DELETE /dependencies/{dependencyId}` in `api/src/routes/dependencies.ts` (`contracts/openapi.yaml`, `If-Match` required, error codes `SELF_LINK`, `DUPLICATE_LINK`, `DEPENDENCY_CYCLE`, `ORDER_CONTRADICTS`)
- [X] T046 [US3] Extend `moveTask` in `api/src/services/rankingService.ts` with predecessor and follower bounds: `lo` from the highest active predecessor's `Task.position`, `hi` from the lowest active follower's `Task.position` (R4, FR-012, FR-013, FR-016); links to inactive tasks add no bound
- [X] T047 [US3] Add the Done gate in `api/src/services/taskService.ts`: setting `Task.status` to Done is refused with `PREDECESSOR_ACTIVE` and the list of active predecessors when any predecessor is ToDo, InProgress, or Blocked (FR-021, R3); Cancelled is not gated
- [X] T048 [US3] Include dependency rows in `TaskList.dependencies` in `api/src/routes/tasks.ts` (`shared/schemas.ts` `Dependency`; FR-011)
- [X] T049 [P] [US3] Implement `DependencyPicker` in `web/src/components/DependencyPicker.tsx` to choose predecessor and follower tasks (FR-011), show `DUPLICATE_LINK`, `SELF_LINK`, `DEPENDENCY_CYCLE`, and `ORDER_CONTRADICTS` messages with the reason (FR-014, FR-015), and mount it inside `web/src/components/TaskEditor.tsx`
- [X] T050 [US3] Show linked predecessors and followers on each task in `web/src/components/TaskLine.tsx` (acceptance scenario 1 of User Story 3)
- [X] T051 [US3] Show the `PREDECESSOR_ACTIVE` refusal with the names of open predecessors in `web/src/components/TaskEditor.tsx` when the user tries to set Done (FR-021)

**Checkpoint**: All three user stories work independently and together.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Validation against the spec and quickstart, performance at scale, accessibility, and hardening.

- [X] T052 [P] Create the load seed script `api/scripts/seed-load.ts` that creates one user with 1,000 tasks across both panels, with dependencies, for performance checks (FR-020)
- [X] T053 Run the manual validation scenarios in `specs/001-task-tracking-ranking/quickstart.md` (sections 1 to 6) and record pass or fail for each in `specs/001-task-tracking-ranking/validation-log.md`, including the privacy check (FR-017) and the stale-view check (FR-018)
- [X] T054 Measure reorder, status change, and link creation with the 1,000-task seed from `api/scripts/seed-load.ts`; record results in `specs/001-task-tracking-ranking/performance-notes.md` against the 1-second target (FR-020, SC-008)
- [X] T055 [P] Accessibility pass on `web/src/pages/TasksPage.tsx`: focus order between panels, keyboard reordering announcements from `web/src/components/SortableTaskList.tsx`, and a non-color cue for inactive tasks beyond strikethrough (FR-008)
- [X] T056 Harden sign-in in `api/src/routes/session.ts` and `api/src/auth/session.ts`: rate-limit failed attempts, set session cookies as HTTP-only and `SameSite=Lax`, and use the argon2id parameters recorded in `specs/001-task-tracking-ranking/research.md` (decision 11)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies. T001 and T002 first; T003 to T006 in parallel after them.
- **Foundational (Phase 2)**: Depends on Setup. Blocks all user stories.
- **User Story 1 (Phase 3)**: Depends on Foundational. This is the MVP.
- **User Story 2 (Phase 4)**: Depends on Foundational and on T023 (task list) and T031 (task hook) from User Story 1.
- **User Story 3 (Phase 5)**: Depends on User Story 2 (T037, the move service) and on T028 and T031 from User Story 1.
- **Polish (Final Phase)**: Depends on all user stories being complete.

### Story Independence

- **User Story 1**: Standalone once Foundational is done.
- **User Story 2**: Ranking works without dependencies (bounds are empty). Independently testable.
- **User Story 3**: Adds bounds and link rules on top of ranking. Its tests do not depend on User Story 2's UI, only on its move service.

### Within Each Story

- Services before routes; routes before UI that calls them.
- Shared domain rules (Foundational) before story services.

---

## Parallel Example: User Story 1

```bash
# After T023 to T030 are done, these web components can be built in parallel:
Task: "T031 Implement the task list hook in web/src/hooks/useTasks.ts"
Task: "T032 Implement TaskLine in web/src/components/TaskLine.tsx"
Task: "T034 Implement CreateTaskForm in web/src/components/CreateTaskForm.tsx"
Task: "T035 Implement TaskEditor in web/src/components/TaskEditor.tsx"
```

## Parallel Example: Foundational

```bash
Task: "T007 Create shared Zod schemas in shared/schemas.ts"
Task: "T011 Implement ranking rules in api/src/domain/ranking.ts"
Task: "T012 Implement active/inactive classification in api/src/domain/status.ts"
Task: "T013 Implement password hashing and sessions in api/src/auth/session.ts"
Task: "T015 Implement the error model in api/src/errors.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (blocks all stories)
3. Complete Phase 3: User Story 1 (T023 to T036)
4. **STOP and VALIDATE**: sign in, create tasks, change status, check panels, delete a task
5. Demo if ready

### Incremental Delivery

1. Setup + Foundational: foundation ready
2. Add User Story 1: validate, demo (MVP)
3. Add User Story 2: validate ranking and stale-view handling
4. Add User Story 3: validate dependencies and Done gate
5. Polish: validation log, performance, accessibility, hardening

---

## Notes

- Task count: 56 total. Setup 6, Foundational 16, User Story 1: 14, User Story 2: 6, User Story 3: 9, Polish 5.
- [P] tasks touch different files and have no dependency on an unfinished task.
- Every task names an exact file path.
- Constraints are cited from `data-model.md`, not restated. Tasks add only what they implement.
