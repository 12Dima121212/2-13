-- Migration number: 0002 	 2026-12-08T19:46:50.552Z
ALTER TABLE tasks ADD COLUMN dueDate TEXT DEFAULT NULL;

CREATE INDEX idx_tasks_due_date ON tasks(dueDate);