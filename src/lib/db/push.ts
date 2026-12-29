import { getSupabase, DEFAULT_USER_ID } from '../supabase'

export interface PushSub {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export async function saveSubscription(userId: string, sub: PushSub): Promise<void> {
  const { error } = await getSupabase()
    .from('push_subscriptions')
    .upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      { onConflict: 'endpoint' },
    )
  if (error) throw error
}

export async function getSubscriptions(userId: string): Promise<PushSub[]> {
  const { data, error } = await getSupabase()
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', userId)
  if (error) throw error
  return data.map((r) => ({
    endpoint: r.endpoint,
    keys: { p256dh: r.p256dh, auth: r.auth },
  }))
}

export async function deleteSubscription(endpoint: string): Promise<void> {
  const { error } = await getSupabase()
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
  if (error) throw error
}

export async function wasNotified(userId: string, eventKey: string): Promise<boolean> {
  const { count, error } = await getSupabase()
    .from('notification_log')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('event_key', eventKey)
  if (error) return false
  return (count ?? 0) > 0
}

export async function markNotified(userId: string, eventKey: string): Promise<void> {
  const { error } = await getSupabase()
    .from('notification_log')
    .upsert(
      { user_id: userId, event_key: eventKey },
      { onConflict: 'user_id,event_key' },
    )
  if (error) throw error
}
