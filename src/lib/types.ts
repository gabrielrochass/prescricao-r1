import type { RuleLevel } from './engine/review-rule'

export type BigArea =
  | 'Clínica Médica'
  | 'Cirurgia'
  | 'Pediatria'
  | 'Ginecologia e Obstetrícia'
  | 'Medicina Preventiva'

export type Category = 'essential' | 'important' | 'complementary'

/** De onde veio o assunto: uma aula da grade do EMR ou um estudo livre. */
export type Source = 'grade' | 'livre'

export interface User {
  id: string
  email: string
  display_name: string
  specialty: string
  rule_level: RuleLevel
  rule_questions: number
  notification_morning: string
  notification_evening: string
  created_at: string
  updated_at: string
}

export interface GradeLesson {
  id: string
  emr_order: number
  name: string
  big_area: BigArea
  category: Category
  relevance: number
  sort_order: number
}

export interface StudyLog {
  id: string
  user_id: string
  subject_id: string
  logged_on: string
  questions_done: number
  questions_correct: number
  accuracy: number
  step: number
  interval_days: number
  streak: number
  created_at: string
}

export interface Subject {
  id: string
  user_id: string
  grade_lesson_id: string | null
  name: string
  big_area: string | null
  source: Source
  step: number
  /** Rodadas seguidas na mesma faixa ou melhor. */
  streak: number
  /** Níveis que o aluno moveu em relação à sugestão da régua. */
  shift_levels: number
  next_date: string
  created_at: string
  updated_at: string
  logs?: StudyLog[]
}

/** Onde o assunto está hoje em relação à data marcada. */
export type SubjectStatus = 'hoje' | 'espera' | 'agendado'
