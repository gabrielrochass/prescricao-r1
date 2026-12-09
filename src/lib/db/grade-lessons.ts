import { getSupabase } from '../supabase'
import type { GradeLesson } from '../types'

/** A grade do EMR inteira, na ordem de prioridade da própria grade. */
export async function getGradeLessons(): Promise<GradeLesson[]> {
  const { data, error } = await getSupabase()
    .from('grade_lessons')
    .select('id, emr_order, name, big_area, category, relevance, sort_order')
    .order('sort_order')
  if (error) throw error
  return data
}

export async function getGradeLessonCount(): Promise<number> {
  const { count, error } = await getSupabase()
    .from('grade_lessons')
    .select('*', { count: 'exact', head: true })
  if (error) throw error
  return count ?? 0
}

/** Próximas aulas da grade que ainda não foram estudadas, na ordem de prioridade. */
export async function getNextSuggestions(trackedIds: string[], limit = 3): Promise<GradeLesson[]> {
  const all = await getGradeLessons()
  const set = new Set(trackedIds)
  return all.filter((l) => !set.has(l.id)).slice(0, limit)
}
