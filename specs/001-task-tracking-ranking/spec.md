# Feature Specification: Task Tracking with Linkage and Ranking

**Feature Branch**: `001-task-tracking-ranking` (project is not a git repository; no branch created)

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "A web-application with task tracking linkage and ranking. The interface consist of two panels: the left one for active tasks and the right one for inactive tasks. A user can create and specify a task on the left panel, which is shown as a line [Subject] - [Status], add notes and set one of the following status: ToDo, InProgress, Blocked, Done, Cancelled. Status "ToDo" is initial. When Done or Closed is set then the task line font becomes strikethrough displaying the task is not active anymore and the line moves to the right panel. The user can link tasks creating dependencies setting preceding tasks and following tasks. The user can rank tasks, use mouse to move task lines up and down changing the ordering. When the tasks have a predecessor, the preceding task must stay above the moved task so that the moved task can't go higher. The same for the followers: a task can't be moved lower than its follower in the list."

## Clarifications

### Session 2026-12-14

- Q: If the same user has the app open in two tabs or devices and reorders tasks in both, what should happen to the second change? → A: Reject a change made from an outdated view, show a notice, and reload the current order.
- Q: How many tasks should one user be able to have at the same time, counting active and inactive together? → A: Up to 1,000 tasks per user.
- Clarification (user request): Users must be able to delete tasks so the pool does not grow without limit. Task deletion is in scope (supersedes the earlier "out of scope" assumption).
- Q: When a user deletes a task that has predecessor or follower links, what should happen to those links? → A: Block deletion while the task still has links; the user must remove the links first.
- Q: Should a user be able to mark a task Done while one of its predecessor tasks is still active? → A: No. A task cannot be marked Done while any of its predecessors is active (ToDo, InProgress or Blocked).
- Q: Besides dragging with the mouse, should users also be able to reorder tasks with the keyboard? → A: Yes. Keyboard shortcuts move the selected task up or down, obeying the same predecessor and follower limits.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a task and track its status (Priority: P1)

A user records a piece of work as a task on the left (active) panel. Each task appears as one line, "[Subject] - [Status]". The user can attach notes and move the task through the statuses ToDo, InProgress, Blocked, Done and Cancelled. New tasks start as ToDo. When a task is set to Done or Cancelled, it is no longer active: its line is struck through and it moves to the right (inactive) panel.

**Why this priority**: This is the core of the product. Without creating tasks, tracking their status and separating active from inactive work, no other part of the feature has value.

**Independent Test**: Create one task, confirm it appears on the left panel as "[Subject] - ToDo", change its status to Done, and confirm it moves to the right panel with a struck-through line.

**Acceptance Scenarios**:

1. **Given** the user has no tasks, **When** the user creates a task with subject "Write report", **Then** a line "Write report - ToDo" appears on the left panel.
2. **Given** a task on the left panel, **When** the user adds notes and saves them, **Then** the notes are stored and shown when the task is opened again.
3. **Given** a task with status ToDo on the left panel, **When** the user sets its status to InProgress, **Then** its line reads "[Subject] - InProgress" and it stays on the left panel.
4. **Given** a task on the left panel, **When** the user sets its status to Done, **Then** the task moves to the right panel and its line is shown in strikethrough font.
5. **Given** a task on the left panel, **When** the user sets its status to Cancelled, **Then** the task moves to the right panel and its line is shown in strikethrough font.
6. **Given** a task on the right panel, **When** the user sets its status to an active status (ToDo, InProgress or Blocked), **Then** the task moves back to the left panel and its strikethrough is removed.

---

### User Story 2 - Rank active tasks by moving them (Priority: P2)

A user sets the priority order of active tasks by dragging task lines up or down on the left panel with the mouse. The chosen order is kept when the user returns to the application.

**Why this priority**: Ranking tells the user what to work on next. It is useful on its own once tasks exist (P1), but it does not depend on dependencies (P3).

**Independent Test**: Create three active tasks A, B and C. Drag C above A and confirm the order is C, A, B. Reload the application and confirm the order is still C, A, B.

**Acceptance Scenarios**:

1. **Given** active tasks A, B, C in that order, **When** the user drags C above A, **Then** the order becomes C, A, B.
2. **Given** the user has changed the order, **When** the user reloads or returns to the application, **Then** the same order is shown.
3. **Given** active tasks in a custom order, **When** the user moves one task to a new position, **Then** the other tasks shift to make room and no task is lost or duplicated.

---

### User Story 3 - Link tasks with predecessor and follower dependencies (Priority: P3)

A user links tasks by naming predecessors (tasks that must come before) and followers (tasks that must come after). While both tasks are active, the ranking respects these links: a task cannot be moved above any of its predecessors, and cannot be moved below any of its followers.

**Why this priority**: Dependencies add structure on top of ranking. They depend on the ranking from P2 and are most useful once users track several related tasks.

**Independent Test**: Create tasks A and B with A above B. Set A as a predecessor of B. Drag B above A and confirm B stops directly below A and cannot pass it.

**Acceptance Scenarios**:

1. **Given** active tasks A (above) and B (below), **When** the user sets A as a predecessor of B, **Then** the dependency is saved and both tasks show it.
2. **Given** A is a predecessor of B and A is above B, **When** the user drags B above A, **Then** B stops directly below A and does not move higher.
3. **Given** C is a follower of B and C is below B, **When** the user drags C above B, **Then** C stops directly below B and does not move higher than B.
4. **Given** B has a follower C, **When** the user drags B below C, **Then** B stops directly above C and does not move lower.
5. **Given** a task has several predecessors, **When** the user drags it upward, **Then** it stops directly below the lowest-ranked of its predecessors.
6. **Given** tasks A and B are active and B is above A, **When** the user tries to set A as a predecessor of B, **Then** the link is refused with a message explaining that the tasks must be reordered first, and nothing changes.

---

### Edge Cases

- A user tries to link a task to itself: the link is refused.
- A user tries to create a dependency cycle (for example A precedes B and B precedes A, directly or through other tasks): the link is refused.
- A predecessor or follower is moved to the inactive panel: the link is kept, but it does not restrict ranking while either task is inactive. Reactivating the task restores the restriction.
- A user drags a task past a constraint in one motion: the task stops at the nearest allowed position next to the constraining task, not beyond it.
- A user tries to create a task with an empty subject: the task is not created and the user is told that a subject is required.
- A task has both a predecessor and a follower: the allowed range is limited by both, and the task cannot leave that range.
- The same user reorders tasks in two tabs or devices: the second change is rejected with a notice, and the current order is reloaded (FR-018).
- A user tries to delete a task that still has predecessor or follower links: deletion is refused with a message, and nothing changes (FR-019).
- A user tries to mark a task Done while a predecessor is still active: the status change is refused and the open predecessors are listed (FR-021).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let a user create a task by entering a subject, and MUST refuse a task with an empty subject.
- **FR-002**: System MUST give every newly created task the status ToDo.
- **FR-003**: System MUST let a user set a task's status to one of: ToDo, InProgress, Blocked, Done, Cancelled.
- **FR-004**: System MUST show each active task as one line in the form "[Subject] - [Status]".
- **FR-005**: System MUST let a user add, view and edit free-text notes on any task.
- **FR-006**: System MUST show two panels: the left panel lists active tasks and the right panel lists inactive tasks.
- **FR-007**: System MUST move a task to the inactive panel when its status is set to Done or Cancelled, and MUST move it back to the active panel when its status is set to ToDo, InProgress or Blocked.
- **FR-008**: System MUST show inactive tasks in strikethrough font.
- **FR-009**: System MUST let a user change the order of active tasks by moving task lines up or down with the mouse.
- **FR-010**: System MUST keep the active task order after the user reloads or returns to the application.
- **FR-011**: System MUST let a user set predecessor tasks and follower tasks for any task, creating dependencies between them.
- **FR-012**: System MUST NOT allow a task to be moved above any of its active predecessors.
- **FR-013**: System MUST NOT allow a task to be moved below any of its active followers.
- **FR-014**: System MUST refuse a dependency that links a task to itself or that would create a dependency cycle.
- **FR-015**: System MUST refuse a new dependency when the current order already contradicts it (the predecessor is ranked below the task, or the follower is ranked above it), and MUST tell the user to reorder the tasks first.
- **FR-016**: System MUST keep a dependency when either task changes panels, and MUST apply the ranking restriction only while both tasks are active.
- **FR-017**: System MUST show each user only the tasks that user created.
- **FR-018**: System MUST reject a reorder or dependency change made from an outdated view of the task list (for example, after the same user changed the order in another tab or device), MUST notify the user that the list changed, and MUST reload the current order.
- **FR-019**: System MUST let a user delete any task they own that has no predecessor or follower links. A deleted task no longer appears on either panel. A task that still has links MUST NOT be deleted until the user removes those links, and the user MUST be told why deletion was refused.
- **FR-020**: System MUST support at least 1,000 tasks per user, counting active and inactive tasks together, and MUST show the result of a reorder or status change within 1 second at that size.
- **FR-021**: System MUST refuse to set a task's status to Done while any of its predecessor tasks is active (ToDo, InProgress or Blocked), and MUST tell the user which predecessors are still active.
- **FR-022**: System MUST let a user move the selected active task up or down with the keyboard, as an alternative to mouse dragging, and MUST apply the same predecessor and follower limits (FR-012, FR-013) to keyboard moves.

### Key Entities *(include if feature involves data)*

- **Task**: A unit of work. Attributes: subject (required), status (one of the five statuses, initially ToDo), notes (free text), and position in the active ranking. A task is active when its status is ToDo, InProgress or Blocked, and inactive when its status is Done or Cancelled.
- **Dependency**: A directed link from a predecessor task to a follower task, meaning the predecessor should come before the follower. Each dependency connects exactly two different tasks owned by the same user. A task may have any number of predecessors and followers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can create a task with a subject and see it on the active panel in under 10 seconds.
- **SC-002**: A user can move a task to a new position in the active ranking with one mouse drag.
- **SC-003**: In 100% of test drags that would break a predecessor or follower limit, the task stops directly next to the limiting task and never passes it.
- **SC-004**: In 100% of cases where a status is changed to Done or Cancelled, the task moves to the inactive panel in strikethrough font without a page reload.
- **SC-005**: In 100% of test runs, the active order is identical before and after a reload.
- **SC-006**: A user can link two tasks as predecessor and follower in under 30 seconds.
- **SC-007**: In 100% of attempts to create a cycle or a self-link, the link is refused and the user sees a message explaining why.
- **SC-008**: With 1,000 tasks in one account, a reorder or status change is visible to the user within 1 second in 95% of attempts.
- **SC-009**: In 100% of attempts to move a task by keyboard past a predecessor or follower limit, the task stops at the limit, the same as with mouse dragging.

## Assumptions

- "Closed" in the request is read as "Cancelled", since no status named Closed is listed. Both Done and Cancelled make a task inactive.
- A task moved back from the inactive panel to an active status is placed at the bottom of the active ranking.
- A newly created task is placed at the bottom of the active ranking.
- Ranking restrictions from dependencies apply only between tasks that are both active.
- The Done block (FR-021) applies only to Done. Setting a task to Cancelled is not blocked by its predecessors, and a task's followers do not block its Done status.
- Dependencies are never created automatically to fix the order. If the current order contradicts a new link, the user reorders the tasks first.
- Each user works with their own tasks. Sharing tasks between users and real-time collaboration are out of scope.
- The user signs in with the product's standard sign-in. Account creation is out of scope for this feature.
- Task deletion is in scope (FR-019). Deleting a task is the way to remove it from the pool; status changes only deactivate a task.
- Notes are plain text.
- The project constitution at `.specify/memory/constitution.md` is still an unfilled template, so no project principles were applied.
