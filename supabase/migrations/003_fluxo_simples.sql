-- Fluxo simples: registrar um estudo e deixar o acerto decidir a revisão.
-- Migration 003

-- ============================================================
-- SAI DO FLUXO
-- O plano deixa de ser gerado pelo app: não há mais agenda a planejar,
-- rodízio a balancear, simulado a corrigir nem limite diário a respeitar.
-- ============================================================
DROP TABLE IF EXISTS area_results CASCADE;
DROP TABLE IF EXISTS simulados CASCADE;
DROP TABLE IF EXISTS week_adjustments CASCADE;
DROP TABLE IF EXISTS agenda_items CASCADE;
DROP TABLE IF EXISTS rotations CASCADE;
DROP TABLE IF EXISTS exams CASCADE;
DROP TABLE IF EXISTS subjects CASCADE;

-- ============================================================
-- 1. USERS — a régua passa a morar no usuário
-- ============================================================
ALTER TABLE users DROP COLUMN IF EXISTS daily_limit_initial;
ALTER TABLE users DROP COLUMN IF EXISTS daily_limit_current;
ALTER TABLE users DROP COLUMN IF EXISTS onboarding_completed;

ALTER TABLE users ADD COLUMN IF NOT EXISTS rule_level TEXT NOT NULL DEFAULT 'padrao';
ALTER TABLE users ADD COLUMN IF NOT EXISTS rule_questions INT NOT NULL DEFAULT 20;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_rule_level_check;
ALTER TABLE users ADD CONSTRAINT users_rule_level_check
  CHECK (rule_level IN ('tranquilo', 'padrao', 'exigente'));

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_rule_questions_check;
ALTER TABLE users ADD CONSTRAINT users_rule_questions_check
  CHECK (rule_questions BETWEEN 1 AND 200);

-- ============================================================
-- 2. SUBJECTS — um assunto em acompanhamento
--    streak: rodadas seguidas na mesma faixa ou melhor, teto de 2
--    shift_levels: quantos níveis o aluno moveu em relação à sugestão
-- ============================================================
CREATE TABLE subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  grade_lesson_id UUID REFERENCES grade_lessons(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  big_area TEXT,
  source TEXT NOT NULL DEFAULT 'grade' CHECK (source IN ('grade', 'livre')),
  step INT NOT NULL DEFAULT 0,
  streak INT NOT NULL DEFAULT 0 CHECK (streak BETWEEN 0 AND 5),
  shift_levels INT NOT NULL DEFAULT 0 CHECK (shift_levels BETWEEN -5 AND 5),
  next_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_subjects_user_next ON subjects(user_id, next_date);
CREATE UNIQUE INDEX idx_subjects_user_lesson ON subjects(user_id, grade_lesson_id)
  WHERE grade_lesson_id IS NOT NULL;

-- ============================================================
-- 3. STUDY_LOGS — cada rodada de questões registrada
-- ============================================================
CREATE TABLE study_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  logged_on DATE NOT NULL DEFAULT CURRENT_DATE,
  questions_done INT NOT NULL CHECK (questions_done > 0),
  questions_correct INT NOT NULL CHECK (questions_correct >= 0),
  accuracy INT NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
  step INT NOT NULL DEFAULT 0,
  interval_days INT NOT NULL,
  streak INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT study_logs_correct_within_done CHECK (questions_correct <= questions_done)
);

CREATE INDEX idx_study_logs_subject ON study_logs(subject_id, logged_on);
CREATE INDEX idx_study_logs_user ON study_logs(user_id, logged_on);

-- ============================================================
-- 4. SEED — o app é de uma pessoa só, e a tela cumprimenta por nome
-- ============================================================
UPDATE users
   SET display_name = 'Duda'
 WHERE id = '00000000-0000-0000-0000-000000000001'
   AND display_name IN ('Estudante', '');

-- ============================================================
-- 5. RLS — segue desligada enquanto o app é de um usuário só
-- ============================================================
ALTER TABLE subjects DISABLE ROW LEVEL SECURITY;
ALTER TABLE study_logs DISABLE ROW LEVEL SECURITY;
