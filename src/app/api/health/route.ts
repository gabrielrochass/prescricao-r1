import { getSupabase, DEFAULT_USER_ID } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const sb = getSupabase()
  const { count, error } = await sb
    .from('subjects')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', DEFAULT_USER_ID)

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 })
  }

  return Response.json({ ok: true, subjects: count, ts: new Date().toISOString() })
}
