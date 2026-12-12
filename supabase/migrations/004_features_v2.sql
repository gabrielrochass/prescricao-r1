-- Migration 004: Features v2
-- 1. needs_questions flag on study_logs
-- 2. daily_goal on users

ALTER TABLE study_logs ADD COLUMN IF NOT EXISTS needs_questions BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_goal INT DEFAULT 30;

-- Update default user with daily goal
UPDATE users SET daily_goal = 30 WHERE id = '00000000-0000-0000-0000-000000000001' AND daily_goal IS NULL;
