import { getSupabase, DEFAULT_USER_ID } from '../supabase'

export interface PlannedStudy {
  id: string
  user_id: string
  grade_lesson_id: string | null
  name: string
  planned_date: string
  done: boolean
  created_at: string
}

export async function getPlannedStudies(): Promise<PlannedStudy[]> {
  const { data, error } = await getSupabase()
    .from('planned_studies')
    .select('*')
    .eq('user_id', DEFAULT_USER_ID)
    .eq('done', false)
    .order('planned_date')
  if (error) throw error
  return data
}

export async function getPlannedForDate(date: string): Promise<PlannedStudy[]> {
  const { data, error } = await getSupabase()
    .from('planned_studies')
    .select('*')
    .eq('user_id', DEFAULT_USER_ID)
    .eq('planned_date', date)
    .eq('done', false)
    .order('created_at')
  if (error) throw error
  return data
}

export async function planStudy(params: {
  gradeLessonId: string | null
  name: string
  plannedDate: string
}): Promise<PlannedStudy> {
  const { data, error } = await getSupabase()
    .from('planned_studies')
    .insert({
      user_id: DEFAULT_USER_ID,
      grade_lesson_id: params.gradeLessonId,
      name: params.name,
      planned_date: params.plannedDate,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function markPlannedDone(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from('planned_studies')
    .update({ done: true })
    .eq('id', id)
  if (error) throw error
}

export async function deletePlanned(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from('planned_studies')
    .delete()
    .eq('id', id)
  if (error) throw error
}
