# Performance Notes: Task Tracking with Linkage and Ranking

**Date**: 2026-12-14 | **Task**: T054 | **Target**: FR-020, SC-008 (result visible within 1 second at 1,000 tasks, 95% of attempts)

## Setup

- Load user with 1,000 tasks (700 active, 300 inactive) and 99 links, created by `npm run seed:load -w api`.
- API on `127.0.0.1:3000`, PostgreSQL 19 beta (embedded, local). See [validation-log.md](./validation-log.md) for the environment caveat.
- Each operation timed from request start to response end, 10 to 20 samples, measured by a Node.js `fetch` client on the same machine.

## Results (server round trip, includes the database transaction)

| Operation | Samples | Median | Max | Target |
|---|---|---|---|---|
| Reorder (`POST /tasks/{id}/move`) | 10 | 11 ms | 12 ms | 1,000 ms |
| Status change, both directions (active to inactive renumbers 699 ranks; inactive to active goes to bottom) | 20 | 7 ms | 15 ms | 1,000 ms |
| Link creation (`POST /dependencies`) | 10 | 4 ms | 5 ms | 1,000 ms |
| Full list load (`GET /tasks`, 1,000 tasks) | 10 | 3 ms | 5 ms | not stated |

All measured operations are far below the 1-second target. The figures exclude browser rendering, which was not timed separately; the browser checks in [validation-log.md](./validation-log.md) confirm the update appears in the UI.

## Why it is fast

- Reorders renumber every affected rank in one `UPDATE ... FROM jsonb_to_recordset(...)` statement, not one query per task.
- Dependency and cycle checks run in memory over the user's link list (at most 1,000 tasks).
- Every list change takes one row lock on the user row and one transaction.

## Not measured

- Load from many concurrent users (out of scope: per-user data, no sharing).
- Browser-side rendering time with 1,000 lines. The active list is a plain list with no virtualization; this could be slow on low-end devices and is a candidate for a follow-up if it shows up in practice.
