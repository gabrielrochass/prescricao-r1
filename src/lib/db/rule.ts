import { getSupabase, DEFAULT_USER_ID } from '../supabase'
import { DEFAULT_RULE, type Rule, type RuleLevel } from '../engine/review-rule'

/** A régua do aluno. Cai no padrão se o usuário ainda não existir no banco. */
export async function getRule(): Promise<Rule> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('rule_level, rule_questions')
    .eq('id', DEFAULT_USER_ID)
    .single()
  if (error || !data) return DEFAULT_RULE
  return { level: data.rule_level as RuleLevel, questions: data.rule_questions }
}

export async function setRuleLevel(level: RuleLevel): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ rule_level: level, updated_at: new Date().toISOString() })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}

/** Nome de quem usa o app, para a tela cumprimentar. */
export const FALLBACK_NAME = 'Duda'

export async function getDisplayName(): Promise<string> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('display_name')
    .eq('id', DEFAULT_USER_ID)
    .single()
  if (error || !data || !data.display_name) return FALLBACK_NAME
  return data.display_name
}

export async function setDisplayName(name: string): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ display_name: name, updated_at: new Date().toISOString() })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}

export async function setRuleQuestions(n: number): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ rule_questions: n, updated_at: new Date().toISOString() })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}

export async function getNotificationSettings(): Promise<{ enabled: boolean }> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('notifications_enabled')
    .eq('id', DEFAULT_USER_ID)
    .single()
  if (error || !data) return { enabled: false }
  return { enabled: data.notifications_enabled ?? false }
}

export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ notifications_enabled: enabled, updated_at: new Date().toISOString() })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}

export interface ExamDate {
  name: string
  date: string
}

export async function getExamDates(): Promise<ExamDate[]> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('exam_dates')
    .eq('id', DEFAULT_USER_ID)
    .single()
  if (error || !data) return []
  return (data.exam_dates as ExamDate[]) ?? []
}

export async function setExamDates(dates: ExamDate[]): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ exam_dates: dates, updated_at: new Date().toISOString() })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}
