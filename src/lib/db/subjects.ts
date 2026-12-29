import { addDays, format } from 'date-fns'
import { getSupabase, DEFAULT_USER_ID } from '../supabase'
import type { Source, Subject, SubjectStatus } from '../types'
import {
  applyRule,
  bands,
  intervalDays,
  rawSuggestion,
  streakFrom,
  type Rule,
  type RuleResult,
} from '../engine/review-rule'

const SELECT = '*, logs:study_logs(*)'
const today = () => format(new Date(), 'yyyy-MM-dd')

/** Os logs vêm da view aninhada sem ordem garantida; o engine depende dela. */
function sortLogs(subject: Subject): Subject {
  const logs = [...(subject.logs ?? [])].sort((a, b) =>
    a.logged_on === b.logged_on ? a.created_at.localeCompare(b.created_at) : a.logged_on.localeCompare(b.logged_on),
  )
  return { ...subject, logs }
}

export async function getSubjects(): Promise<Subject[]> {
  const { data, error } = await getSupabase()
    .from('subjects')
    .select(SELECT)
    .eq('user_id', DEFAULT_USER_ID)
    .order('next_date')
  if (error) throw error
  return (data as Subject[]).map(sortLogs)
}

export async function getSubject(id: string): Promise<Subject | null> {
  const { data, error } = await getSupabase().from('subjects').select(SELECT).eq('id', id).single()
  if (error || !data) return null
  return sortLogs(data as Subject)
}

export async function getTrackedLessonIds(): Promise<string[]> {
  const { data, error } = await getSupabase()
    .from('subjects')
    .select('grade_lesson_id')
    .eq('user_id', DEFAULT_USER_ID)
    .not('grade_lesson_id', 'is', null)
  if (error) throw error
  return data.map((row) => row.grade_lesson_id as string)
}

export function statusOf(subject: Subject, reference = today()): SubjectStatus {
  if (subject.next_date < reference) return 'espera'
  if (subject.next_date === reference) return 'hoje'
  return 'agendado'
}

export const lastLogOf = (subject: Subject) => subject.logs?.[subject.logs.length - 1] ?? null

export interface SavedStudy {
  subject: Subject
  result: RuleResult
}

/**
 * Registra uma rodada: grava o log, atualiza a régua do assunto e marca a data.
 * Cria o assunto quando é o primeiro registro dele.
 */
export async function saveStudy(params: {
  rule: Rule
  subjectId: string | null
  name: string
  bigArea: string | null
  source: Source
  gradeLessonId: string | null
  done: number
  correct: number
  loggedOn?: string
  needsQuestions?: boolean
  durationMinutes?: number
}): Promise<SavedStudy> {
  const { rule, subjectId, done, correct } = params
  const logDate = params.loggedOn ?? today()
  // Find existing subject: by id, by grade_lesson_id, or by name (case-insensitive)
  let existing: Subject | null = null
  if (subjectId) {
    existing = await getSubject(subjectId)
  } else if (params.gradeLessonId) {
    const { data } = await getSupabase()
      .from('subjects')
      .select(SELECT)
      .eq('user_id', DEFAULT_USER_ID)
      .eq('grade_lesson_id', params.gradeLessonId)
      .single()
    if (data) existing = sortLogs(data as Subject)
  }
  if (!existing && params.name.trim()) {
    const { data } = await getSupabase()
      .from('subjects')
      .select(SELECT)
      .eq('user_id', DEFAULT_USER_ID)
      .ilike('name', params.name.trim())
      .single()
    if (data) existing = sortLogs(data as Subject)
  }
  const last = existing ? lastLogOf(existing) : null

  const result = applyRule({
    rule,
    done: done || 1, // avoid division by zero in engine
    correct,
    previousAccuracy: last ? last.accuracy : null,
    streak: existing?.streak ?? 0,
    shift: existing?.shift_levels ?? 0,
  })

  // If no questions done, force 1-day interval as reminder
  if (params.needsQuestions) {
    result.intervalDays = 1
    result.accuracy = 0
  }

  const step = existing ? Math.min(existing.step + 1, 9) : 0
  const nextDate = format(addDays(new Date(logDate + 'T12:00:00'), result.intervalDays), 'yyyy-MM-dd')

  let subject: Subject
  if (existing) {
    const { data, error } = await getSupabase()
      .from('subjects')
      .update({
        step,
        streak: result.streak,
        next_date: nextDate,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select(SELECT)
      .single()
    if (error) throw error
    subject = data as Subject
  } else {
    const { data, error } = await getSupabase()
      .from('subjects')
      .insert({
        user_id: DEFAULT_USER_ID,
        grade_lesson_id: params.gradeLessonId,
        name: params.name,
        big_area: params.bigArea,
        source: params.source,
        step,
        streak: result.streak,
        shift_levels: 0,
        next_date: nextDate,
      })
      .select(SELECT)
      .single()
    if (error) throw error
    subject = data as Subject
  }

  const logInsert: Record<string, unknown> = {
    user_id: DEFAULT_USER_ID,
    subject_id: subject.id,
    logged_on: logDate,
    questions_done: done,
    questions_correct: correct,
    accuracy: result.accuracy,
    step,
    interval_days: result.intervalDays,
    streak: result.streak,
    needs_questions: params.needsQuestions ?? false,
  }
  if (params.durationMinutes) logInsert.duration_minutes = params.durationMinutes
  const { error: logError } = await getSupabase().from('study_logs').insert(logInsert)
  if (logError) throw logError

  const saved = await getSubject(subject.id)
  return { subject: saved ?? sortLogs(subject), result }
}

/**
 * O aluno escolhe outra data para a próxima revisão. O deslocamento fica
 * guardado no assunto e passa a valer nas revisões seguintes dele.
 */
export async function setIntervalIndex(subject: Subject, accuracy: number, index: number, rule: Rule): Promise<Subject> {
  const shift = index - rawSuggestion(rule.level, accuracy, subject.streak)
  const days = bands(rule.level)[index][1]
  const nextDate = format(addDays(new Date(), days), 'yyyy-MM-dd')
  const { data, error } = await getSupabase()
    .from('subjects')
    .update({ shift_levels: shift, next_date: nextDate, updated_at: new Date().toISOString() })
    .eq('id', subject.id)
    .select(SELECT)
    .single()
  if (error) throw error
  return sortLogs(data as Subject)
}

/** Desfaz o ajuste manual e recalcula a data pelo último registro. */
export async function clearShift(subject: Subject, rule: Rule): Promise<Subject> {
  const last = lastLogOf(subject)
  const updates: Record<string, unknown> = { shift_levels: 0, updated_at: new Date().toISOString() }
  if (last) {
    const days = intervalDays(rule.level, last.accuracy, 0, subject.streak)
    updates.next_date = format(addDays(new Date(last.logged_on + 'T00:00:00'), days), 'yyyy-MM-dd')
  }
  const { data, error } = await getSupabase()
    .from('subjects')
    .update(updates)
    .eq('id', subject.id)
    .select(SELECT)
    .single()
  if (error) throw error
  return sortLogs(data as Subject)
}

/**
 * Trocar o nível da régua move a tabela inteira, então as datas marcadas
 * precisam ser recalculadas a partir do último registro de cada assunto.
 */
export async function recalcAll(rule: Rule): Promise<void> {
  const subjects = await getSubjects()
  await Promise.all(
    subjects.map((subject) => {
      const last = lastLogOf(subject)
      if (!last) return Promise.resolve()
      const streak = streakFrom(rule.level, (subject.logs ?? []).map((l) => l.accuracy))
      const days = intervalDays(rule.level, last.accuracy, subject.shift_levels, streak)
      const nextDate = format(addDays(new Date(last.logged_on + 'T00:00:00'), days), 'yyyy-MM-dd')
      return getSupabase()
        .from('subjects')
        .update({ streak, next_date: nextDate, updated_at: new Date().toISOString() })
        .eq('id', subject.id)
        .then(() => undefined)
    }),
  )
}

/** Exclui o assunto e todos os logs associados. */
export async function deleteSubject(id: string): Promise<void> {
  const { error } = await getSupabase().from('subjects').delete().eq('id', id)
  if (error) throw error
}

/** Move revisão para uma nova data. */
export async function moveReviewDate(subjectId: string, newDate: string): Promise<void> {
  const { error } = await getSupabase()
    .from('subjects')
    .update({ next_date: newDate, updated_at: new Date().toISOString() })
    .eq('id', subjectId)
  if (error) throw error
}

/** Total de questões feitas em um dia. */
export async function getQuestionsOnDate(date: string): Promise<number> {
  const { data, error } = await getSupabase()
    .from('study_logs')
    .select('questions_done')
    .eq('user_id', DEFAULT_USER_ID)
    .eq('logged_on', date)
  if (error) throw error
  return data.reduce((sum, row) => sum + (row.questions_done ?? 0), 0)
}

/** Meta diária do usuário. */
export async function getDailyGoal(): Promise<number> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('daily_goal')
    .eq('id', DEFAULT_USER_ID)
    .single()
  if (error) return 30
  return data.daily_goal ?? 30
}

export async function setDailyGoal(goal: number): Promise<void> {
  const { error } = await getSupabase()
    .from('users')
    .update({ daily_goal: goal })
    .eq('id', DEFAULT_USER_ID)
  if (error) throw error
}

/** Excluir um log específico e recalcular subject pelo último log restante. */
export async function deleteLog(logId: string, subjectId: string, rule: Rule): Promise<Subject | null> {
  const { error } = await getSupabase().from('study_logs').delete().eq('id', logId)
  if (error) throw error

  const subject = await getSubject(subjectId)
  if (!subject) return null

  const last = lastLogOf(subject)
  if (last) {
    const streak = streakFrom(rule.level, (subject.logs ?? []).map(l => l.accuracy))
    const days = intervalDays(rule.level, last.accuracy, subject.shift_levels, streak)
    const nextDate = format(addDays(new Date(last.logged_on + 'T00:00:00'), days), 'yyyy-MM-dd')
    await getSupabase().from('subjects').update({
      step: Math.max(0, (subject.logs?.length ?? 1) - 1),
      streak,
      next_date: nextDate,
      updated_at: new Date().toISOString(),
    }).eq('id', subjectId)
  } else {
    // No logs left — delete subject
    await getSupabase().from('subjects').delete().eq('id', subjectId)
    return null
  }

  return getSubject(subjectId)
}

/** Editar nome e/ou area de um subject. */
export async function updateSubject(id: string, name: string, bigArea: string | null): Promise<Subject> {
  const { data, error } = await getSupabase()
    .from('subjects')
    .update({ name, big_area: bigArea, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(SELECT)
    .single()
  if (error) throw error
  return sortLogs(data as Subject)
}

/** Editar campos de um log e recalcular subject. */
export async function updateLog(
  logId: string,
  fields: { logged_on?: string; questions_done?: number; questions_correct?: number },
  subjectId: string,
  rule: Rule,
): Promise<Subject | null> {
  const updates: Record<string, unknown> = {}
  if (fields.logged_on !== undefined) updates.logged_on = fields.logged_on
  if (fields.questions_done !== undefined) updates.questions_done = fields.questions_done
  if (fields.questions_correct !== undefined) updates.questions_correct = fields.questions_correct
  if (fields.questions_done !== undefined || fields.questions_correct !== undefined) {
    const done = fields.questions_done ?? 0
    const correct = fields.questions_correct ?? 0
    updates.accuracy = done > 0 ? Math.round((correct / done) * 100) : 0
  }

  const { error } = await getSupabase().from('study_logs').update(updates).eq('id', logId)
  if (error) throw error

  const subject = await getSubject(subjectId)
  if (!subject) return null

  const last = lastLogOf(subject)
  if (last) {
    const streak = streakFrom(rule.level, (subject.logs ?? []).map(l => l.accuracy))
    const days = intervalDays(rule.level, last.accuracy, subject.shift_levels, streak)
    const nextDate = format(addDays(new Date(last.logged_on + 'T00:00:00'), days), 'yyyy-MM-dd')
    await getSupabase().from('subjects').update({
      next_date: nextDate,
      streak,
      updated_at: new Date().toISOString(),
    }).eq('id', subjectId)
  }

  return getSubject(subjectId)
}

/** @deprecated Use updateLog instead */
export async function updateLogDate(logId: string, newDate: string, subjectId: string, rule: Rule): Promise<Subject | null> {
  return updateLog(logId, { logged_on: newDate }, subjectId, rule)
}
