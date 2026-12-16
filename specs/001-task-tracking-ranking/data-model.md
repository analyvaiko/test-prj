# Data Model: Task Tracking with Linkage and Ranking

**Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Entities

### User

| Field | Type | Constraints | Source |
|-------|------|-------------|--------|
| id | UUID | primary key | |
| email | text | unique, lower-cased, required | sign-in (spec assumption) |
| password_hash | text | argon2id hash, required | sign-in |
| list_version | integer | default 0; incremented on every list-changing mutation | FR-018 |
| created_at | timestamptz | required | |

### Task

| Field | Type | Constraints | Source |
|-------|------|-------------|--------|
| id | UUID | primary key | |
| user_id | UUID | foreign key to User, required, indexed | FR-017 |
| subject | text | required; 1–200 characters after trimming | FR-001, decision 13 |
| status | enum | one of `ToDo`, `InProgress`, `Blocked`, `Done`, `Cancelled`; default `ToDo` | FR-002, FR-003 |
| notes | text | nullable; up to 10,000 characters | FR-005, decision 13 |
| position | integer | `0..n-1` among active tasks of the same user; `NULL` when inactive | FR-009, FR-010 |
| created_at, updated_at | timestamptz | required | |

Indexes: `(user_id, status)`; unique `(user_id, position)` where `position IS NOT NULL` (deferrable, so a renumbering transaction can run).

**Derived**: `active` = status in {ToDo, InProgress, Blocked}. `inactive` = status in {Done, Cancelled} (spec Assumptions; Clarification Q-Cancelled).

### Dependency

| Field | Type | Constraints | Source |
|-------|------|-------------|--------|
| id | UUID | primary key | |
| user_id | UUID | foreign key to User, required | FR-017 |
| predecessor_id | UUID | foreign key to Task, required | FR-011 |
| follower_id | UUID | foreign key to Task, required | FR-011 |

Constraints: `predecessor_id <> follower_id` (FR-014, self-link); unique `(predecessor_id, follower_id)` (no duplicate links); both tasks must have the same `user_id` as the dependency (enforced by a composite foreign key on `(user_id, task_id)`). A link is directed: the predecessor is expected above the follower.

### Session

| Field | Type | Constraints |
|-------|------|-------------|
| id | text | random token; hashed at rest |
| user_id | UUID | foreign key to User |
| expires_at | timestamptz | required |

## Relationships

- User 1 — * Task
- User 1 — * Dependency
- Task * — * Task through Dependency (as predecessor and as follower)
- User 1 — * Session

## Ordering and status rules

These rules are implemented as pure functions in `api/src/domain/` and checked by the server in the same transaction as the change.

### R1. Active ranking is contiguous

Active tasks of one user have positions `0..k-1` with no gaps or duplicates. Inactive tasks have no position.

### R2. Create

New task: status `ToDo`, position `k` (bottom of active ranking). Bumps `list_version`.

### R3. Status change (FR-003, FR-007, FR-021)

| From → To | Effect |
|-----------|--------|
| active → active | Position unchanged. |
| active → inactive (Done or Cancelled) | Task leaves the active ranking: its position becomes `NULL` and active tasks below it move up by one. |
| inactive → active | Task is placed at the bottom of the active ranking (position `k`). |
| any → Done | **Refused** with `PREDECESSOR_ACTIVE` if any predecessor has an active status (FR-021). Cancelled is not blocked (Assumption). |

### R4. Move (FR-009, FR-012, FR-013, FR-022)

Let `P` = positions of active predecessors of the moved task, and `F` = positions of active followers.

- `lo` = `max(P) + 1`, or `0` if there are no active predecessors.
- `hi` = `min(F) − 1`, or `k − 1` if there are no active followers.
- Requested target `t` is clamped to `[lo, hi]`. The result is the nearest allowed position, never past a constraint (edge case in spec).
- Tasks between the old and new position shift by one; the moved task takes `t`.

Invariant maintained: for every dependency where both tasks are active, `position(predecessor) < position(follower)`. Clamping guarantees this because the order was valid before the move.

### R5. Create link (FR-011, FR-014, FR-015)

Refused, in this order, with a specific error code:

1. `SELF_LINK`: predecessor equals follower.
2. `DUPLICATE_LINK`: the same pair already exists.
3. `DEPENDENCY_CYCLE`: adding predecessor → follower would create a cycle. Checked by depth-first search from follower over existing dependencies, looking for predecessor.
4. `ORDER_CONTRADICTS`: both tasks are active and `position(predecessor) > position(follower)`. The response names the tasks; the user must reorder first (FR-015, Clarification: no automatic reorder).

Links between an active and an inactive task are allowed and create no ordering rule while one is inactive (FR-016).

### R6. Remove link

Deletes the dependency row. No ranking change.

### R7. Delete task (FR-019, from Clarification Q3)

- Refused with `TASK_HAS_LINKS` if the task has any dependency row as predecessor or follower.
- Otherwise the task is removed. If it was active, active tasks below it move up by one (R1 holds).

### R8. Version check (FR-018)

Every list-changing request carries `If-Match: <list_version>`. Under a row lock on the User row:

- If the header differs from `User.list_version`, respond `409 STALE_VIEW` with the current list and version. Nothing changes.
- Otherwise apply the change, increment `list_version`, and respond with the new list and version.

Notes-only edits (`PATCH` with only `notes`) do not change the ordering and do not bump the version.

## State transitions (summary)

```text
            create
              │
              ▼
          ┌───────┐   status ToDo/InProgress/Blocked   ┌──────────┐
          │ active │ ◄─────────────────────────────────► │ inactive │
          └───────┘   status Done/Cancelled              └──────────┘
              │                                              │
              └── Done refused while a predecessor is active ┘ (applies to the active→Done path)
```

Status values inside the active group are free to change without moving the task. Only the active/inactive boundary affects the ranking.

## Error codes

| Code | HTTP | When |
|------|------|------|
| `SUBJECT_REQUIRED` | 422 | Empty or whitespace-only subject (FR-001) |
| `SELF_LINK` | 422 | Task linked to itself (FR-014) |
| `DUPLICATE_LINK` | 409 | Same link already exists |
| `DEPENDENCY_CYCLE` | 422 | Link would create a cycle (FR-014) |
| `ORDER_CONTRADICTS` | 422 | Link contradicts the current active order (FR-015) |
| `PREDECESSOR_ACTIVE` | 422 | Done requested while a predecessor is active (FR-021) |
| `TASK_HAS_LINKS` | 409 | Delete requested while the task has links (FR-019) |
| `STALE_VIEW` | 409 | `If-Match` does not match `list_version` (FR-018) |
| `NOT_FOUND` | 404 | Task or link missing, or owned by another user (FR-017; the same code is used so other users' tasks are not revealed) |
