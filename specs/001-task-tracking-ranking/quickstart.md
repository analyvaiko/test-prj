# Quickstart: Task Tracking with Linkage and Ranking

**Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

This guide describes how to run the feature and check it against the spec. The commands below are the planned ones; they are created during implementation (see `tasks.md`).

## Prerequisites

- Node.js 22 LTS and npm
- Docker (for local PostgreSQL 16 and integration tests)
- A modern browser for manual checks

## Setup

```bash
docker compose up -d db          # PostgreSQL 16 on localhost
npm install                      # installs api/ and web/ workspaces
npm run db:migrate               # applies Drizzle migrations
npm run db:seed                  # creates the development user (account creation is out of scope)
```

## Run

```bash
npm run dev                      # API on :3000, web app on :5173
```

Open `http://localhost:5173` and sign in with the development user created by `npm run db:seed`.

## Automated checks

```bash
npm run test:unit                # ordering rules, no database (api/test/unit)
npm run test:integration         # API against PostgreSQL (api/test/integration)
npm run test:web                 # component tests (web/test)
npm run test:e2e                 # Playwright scenarios (e2e/)
```

Expected: all suites pass. Playwright scenarios map to the acceptance scenarios below.

## Manual validation scenarios

Each scenario points to the spec requirement it proves and the API contract in [contracts/openapi.yaml](./contracts/openapi.yaml).

### 1. Create and status (User Story 1)

1. Create task "Write report". Expect the line `Write report - ToDo` on the left panel. (FR-001, FR-002, FR-004)
2. Add notes, save, reopen. Expect the notes to persist. (FR-005)
3. Set status to InProgress. Expect the line to stay on the left. (FR-003)
4. Set status to Done. Expect the task on the right panel in strikethrough. (FR-007, FR-008)
5. Set status to Cancelled on another task. Expect the same result. (Assumption: Cancelled is inactive)
6. Set a task on the right panel back to Blocked. Expect it back on the left, at the bottom. (FR-007)

### 2. Ranking (User Story 2)

1. Create tasks A, B, C. Drag C above A. Expect order C, A, B. (FR-009)
2. Reload. Expect the same order. (FR-010)
3. Repeat with the keyboard only: focus C, press Space, press Up, press Space. Expect the same result. (FR-022)

### 3. Dependencies and limits (User Story 3)

1. With A above B, set A as predecessor of B. Expect the link to show on both. (FR-011)
2. Drag B above A. Expect B to stop directly below A. (FR-012, SC-003)
3. Create C below B, set B as predecessor of C, then drag C above B. Expect C to stop directly below B. (FR-013)
4. Drag B below C (C is B's follower). Expect B to stop directly above C. (FR-013)
5. With B above A, try to set A as predecessor of B. Expect refusal with `ORDER_CONTRADICTS`. (FR-015)
6. Try to link a task to itself, then try a cycle A → B → A. Expect `SELF_LINK` and `DEPENDENCY_CYCLE`. (FR-014)
7. With A (predecessor) still ToDo, try to set B (follower) to Done. Expect refusal with `PREDECESSOR_ACTIVE` listing A. (FR-021)
8. Try to delete B while it still has the link. Expect `TASK_HAS_LINKS`. Remove the link, then delete. Expect B gone from both panels. (FR-019)

### 4. Concurrency (FR-018)

1. Open the app in two tabs as the same user.
2. In tab 1, move a task. Expect success.
3. In tab 2 (still showing the old order), move a task. Expect a notice that the list changed and the current order reloaded, with no change applied.

### 5. Scale (FR-020, SC-008)

1. Seed one user with 1,000 tasks (seed script created during implementation).
2. Move a task, change a status, and create a link. Expect each result visible within 1 second.

### 6. Privacy (FR-017)

1. Sign in as a second user. Request the first user's task by ID through the API. Expect `NOT_FOUND`.

## Done when

All automated suites pass and every scenario above behaves as expected.
