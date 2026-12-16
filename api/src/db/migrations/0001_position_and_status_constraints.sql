-- Ranking positions are unique per user, checked at commit so a move can shuffle them in one statement (data-model.md: Task.position).
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_position_key" UNIQUE ("user_id", "position") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
-- Status values from data-model.md: Task.status.
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_status_valid" CHECK ("status" IN ('ToDo', 'InProgress', 'Blocked', 'Done', 'Cancelled'));
