-- Exam countdown dates + study timer
ALTER TABLE users ADD COLUMN IF NOT EXISTS exam_dates JSONB DEFAULT '[]';
ALTER TABLE study_logs ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
