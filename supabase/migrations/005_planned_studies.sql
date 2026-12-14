-- Migration 005: Planned studies (programação de estudo)
CREATE TABLE IF NOT EXISTS planned_studies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  grade_lesson_id UUID REFERENCES grade_lessons(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  planned_date DATE NOT NULL,
  done BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_planned_studies_date ON planned_studies(user_id, planned_date);
ALTER TABLE planned_studies DISABLE ROW LEVEL SECURITY;
