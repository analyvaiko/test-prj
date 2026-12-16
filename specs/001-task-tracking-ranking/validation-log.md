# Validation Log: Task Tracking with Linkage and Ranking

**Date**: 2026-12-14 | **Tasks**: T053 | **Quickstart**: [quickstart.md](./quickstart.md)

## Environment

- Node.js 24.5.0, npm 11.5.1, Chrome (stable, driven through `playwright-core`)
- PostgreSQL: **19.0.0-beta.20** via the `embedded-postgres` npm package (no Docker on this machine). The target in plan.md is PostgreSQL 16. The SQL used is standard, but the migrations have not been run on 16 yet. Run `docker compose up -d db` on a machine with Docker and re-run before release.
- API on `127.0.0.1:3000`, web dev server on `localhost:5173` with `/api` proxied.

The check scripts are in the session scratchpad, not in the repository (tests were not requested in tasks.md).

## Results

### API scenarios (38 checks, all passed)

| Area | Checks | Result |
|---|---|---|
| Sign-in, wrong password | 2 | pass |
| Create, subject required, notes-only edit without version bump | 5 | pass |
| Stale view rejected with `STALE_VIEW` and current list (FR-018) | 2 | pass |
| Status change keeps active task ranked (FR-003, FR-007) | 1 | pass |
| Move, order persists across reload (FR-009, FR-010) | 3 | pass |
| Predecessor clamp, follower clamp (FR-012, FR-013) | 3 | pass |
| `DEPENDENCY_CYCLE`, `SELF_LINK`, `ORDER_CONTRADICTS` (FR-014, FR-015) | 3 | pass |
| `PREDECESSOR_ACTIVE` on Done, names the predecessor (FR-021) | 2 | pass |
| `TASK_HAS_LINKS` on delete (FR-019) | 1 | pass |
| Cancelled moves to inactive; Done allowed after predecessor is inactive (FR-007, FR-016) | 4 | pass |
| Reactivation goes to bottom; `TASK_INACTIVE` on move of inactive task | 2 | pass |
| Delete without links keeps positions contiguous (R7, R1) | 3 | pass |
| Other user gets `NOT_FOUND`, sees only own tasks (FR-017) | 2 | pass |
| Sign-out ends session | 2 | pass |

### Browser checks (Chrome)

| Area | Checks | Result |
|---|---|---|
| Sign-in, create, lines read `[Subject] - ToDo` (FR-001, FR-002, FR-004) | 2 | pass |
| Empty subject refused in the form (FR-001) | 1 | pass |
| Keyboard move (Space, arrows, Space) reorders and persists after reload (FR-022, FR-010) | 2 | pass |
| Mouse drag reorders (FR-009) | 1 | pass |
| Done moves task to inactive panel, strikethrough (FR-007, FR-008) | 3 | pass |
| Two tabs: stale change rejected with notice, second tab shows current order (FR-018) | 3 | pass |
| Phone width (390 px): no horizontal scroll | 1 | pass |
| Console errors | 1 | only the expected `401` responses from the signed-out session probe (see note) |
| Dependency UI: link added, shown on line as "after: Plan" (FR-011) | 2 | pass |
| Done refused in UI with predecessor named (FR-021) | 2 | pass |

Note on the console check: the app asks `GET /api/tasks` on load to decide whether to show sign-in. A signed-out visitor gets `401`, and the browser logs it. This is intended and is not an error.

### Quickstart scenario coverage

| Scenario | Covered by |
|---|---|
| 1. Create and status | API and browser |
| 2. Ranking (mouse and keyboard) | Browser |
| 3. Dependencies and limits | API (all refusals and clamps); browser for the Done refusal and link display |
| 4. Concurrency (two tabs) | Browser |
| 5. Scale (1,000 tasks, 1 second) | API timing, see [performance-notes.md](./performance-notes.md) |
| 6. Privacy | API |

## Open items

- PostgreSQL 16.16 re-run via `docker compose up -d db` (Colima engine): migrations applied, 38 of 38 API checks pass, reorder median 13 ms, status change median 12 ms, link median 7 ms at 1,000 tasks.
- Run with real sign-in credentials instead of the development seed user before any shared use.
- Browser checks ran against the Vite dev server, not a production build.
