# Implementation Plan: Task Tracking with Linkage and Ranking

**Branch**: `001-task-tracking-ranking` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Note**: This plan was produced by `/speckit-plan`. Phase 0 output is in [research.md](./research.md); Phase 1 output is in [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml) and [quickstart.md](./quickstart.md).

## Summary

A signed-in user manages their own tasks in a web application with two panels. The left panel holds active tasks (ToDo, InProgress, Blocked), ordered by a rank the user sets by dragging or by keyboard. The right panel holds inactive tasks (Done, Cancelled), shown in strikethrough. Tasks can be linked as predecessors and followers. The server enforces the ordering rules: a task cannot be ranked above its active predecessors or below its active followers, a link cannot contradict the current order or create a cycle, and a task with active predecessors cannot be marked Done. Changes made from an outdated view are rejected, and the user reloads the current order.

Technical approach (details in [research.md](./research.md)): TypeScript end to end. React single-page frontend with an accessible sortable list, Fastify JSON API, PostgreSQL storage with transactions around every ordering change, and an `If-Match` version check for optimistic concurrency.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 LTS

**Primary Dependencies**: React 18+ with Vite (frontend); Fastify (API); Zod (request validation and shared types); dnd-kit (drag and keyboard reordering); Drizzle ORM (data access and migrations); argon2 (password hashing)

**Storage**: PostgreSQL 16 (one database; tables `users`, `tasks`, `dependencies`, `sessions`)

**Testing**: Vitest (unit tests for ranking and dependency rules; API integration tests against a real PostgreSQL); React Testing Library (component tests); Playwright (end-to-end tests for drag, keyboard move, status panels and conflict handling)

**Target Platform**: Modern desktop and mobile browsers (last two versions of Chrome, Firefox, Safari, Edge); Linux containers for the API and database

**Project Type**: Web application (frontend + backend)

**Performance Goals**: Reorder, status change and link creation visible within 1 second at 1,000 tasks per user (FR-020, SC-008); page load of a 1,000-task list under 2 seconds on a broadband connection

**Constraints**: Up to 1,000 tasks per user across both panels (FR-020); subject up to 200 characters; notes up to 10,000 characters (planning defaults, see research.md); every list-changing mutation is atomic and version-checked (FR-018); all ordering rules enforced on the server, not only in the browser

**Scale/Scope**: Per-user data only; no sharing (spec assumption). Expected load is small: personal or small-team usage. Design target is 1,000 tasks per user; the schema does not need partitioning.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` still contains the unfilled template placeholders (`[PRINCIPLE_1_NAME]`, `[GOVERNANCE_RULES]`, etc.). It defines no ratified principles, so there are no gates to evaluate. Result: **not evaluated; no violations found**.

Recommended follow-up: ratify a constitution (`/speckit-constitution`) so future plans can be gated. This does not block the design below.

## Project Structure

### Documentation (this feature)

```text
specs/001-task-tracking-ranking/
├── spec.md                  # Feature specification (with clarifications)
├── plan.md                  # This file
├── research.md              # Phase 0: technology and design decisions
├── data-model.md            # Phase 1: entities, rules, state transitions
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   └── openapi.yaml         # Phase 1: HTTP API contract
├── checklists/
│   └── requirements.md      # Spec quality checklist
└── tasks.md                 # Created by /speckit-tasks (not by this command)
```

### Source Code (repository root)

```text
api/
├── src/
│   ├── routes/              # HTTP handlers: auth, tasks, dependencies
│   ├── domain/
│   │   ├── ranking.ts       # Position math, move clamping (FR-009, FR-012, FR-013)
│   │   ├── dependencies.ts  # Self-link, duplicate, cycle and order checks (FR-014, FR-015)
│   │   └── status.ts        # Active/inactive rules, Done block (FR-007, FR-021)
│   ├── db/
│   │   ├── schema.ts        # Drizzle table definitions
│   │   └── migrations/
│   ├── auth/                # Sign-in, password hashing, sessions
│   └── app.ts               # Server bootstrap
└── test/
    ├── unit/                # Domain rules, no database
    └── integration/         # Routes against PostgreSQL

web/
├── src/
│   ├── components/          # TaskPanel, TaskLine, TaskEditor, DependencyPicker
│   ├── hooks/               # useTasks (load + version), useMoveTask
│   ├── api/                 # Typed client generated from shared Zod schemas
│   └── App.tsx
└── test/

e2e/
└── tasks.spec.ts            # Playwright scenarios from spec acceptance criteria

docker-compose.yml           # Local PostgreSQL for development and tests
```

**Structure Decision**: Web application layout (`api/` + `web/`) with a separate `e2e/` suite. The ordering rules live in `api/src/domain/` as pure functions, so they can be unit-tested without a database and reused by the API. The browser uses the same rules only to disable impossible moves early; the server is the authority.

## Complexity Tracking

No constitution violations to justify. Two choices add weight and are justified by the spec:

| Choice | Why Needed | Simpler Alternative Rejected Because |
|--------|------------|-------------------------------------|
| Separate `api/` and `web/` packages | Ordering rules must be enforced server-side (FR-012, FR-013, FR-018) | A browser-only app could be bypassed by a second tab or device, and would not protect the rules |
| PostgreSQL with transactions | Reorders renumber several rows at once, and two tabs can race | SQLite or files risk partial reorders under concurrent writes across devices |
