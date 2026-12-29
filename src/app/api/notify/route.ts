import * as webpush from 'web-push'
import { getSupabase, DEFAULT_USER_ID } from '@/lib/supabase'
import { getSubscriptions, wasNotified, markNotified } from '@/lib/db/push'
import { verseByTheme, formatVerse, type VerseTheme } from '@/lib/verses'

const BRT_OFFSET = -3

function brtHour(): number {
  const now = new Date()
  return (now.getUTCHours() + 24 + BRT_OFFSET) % 24
}

function todayBRT(): string {
  const now = new Date()
  const brt = new Date(now.getTime() + BRT_OFFSET * 3600_000)
  return brt.toISOString().slice(0, 10)
}

function inWindow(hour: number, start: number, end: number): boolean {
  return hour >= start && hour < end
}

interface NotifPayload {
  title: string
  body: string
  url: string
  tag: string
}

interface EventRule {
  key: string
  window: [number, number]
  theme: VerseTheme
  evaluate: (ctx: Context) => NotifPayload | null
}

interface Context {
  today: string
  name: string
  reviewsDue: number
  reviewsDueNames: string[]
  overdueCount: number
  oldestOverdueName: string
  oldestOverdueDays: number
  plannedToday: string[]
  logsTodayCount: number
  questionsDone: number
  questionsCorrect: number
  dailyGoal: number
  streak: number
  weekReviews: number
  weekPlanned: number
  isMonday: boolean
}

const EVENTS: EventRule[] = [
  {
    key: 'reviews_due',
    window: [7, 9],
    theme: 'sabedoria',
    evaluate: (ctx) => {
      if (ctx.reviewsDue === 0) return null
      const top = ctx.reviewsDueNames.slice(0, 3).join(', ')
      return {
        title: 'Revisões pra hoje',
        body: `${ctx.reviewsDue} assunto${ctx.reviewsDue > 1 ? 's' : ''} te esperam: ${top}`,
        url: '/hoje',
        tag: 'reviews-due',
      }
    },
  },
  {
    key: 'planned_today',
    window: [7, 9],
    theme: 'coragem',
    evaluate: (ctx) => {
      if (ctx.plannedToday.length === 0) return null
      const names = ctx.plannedToday.slice(0, 2).join(', ')
      return {
        title: 'Estudo programado pra hoje',
        body: `${names}: tá na hora de estudar!`,
        url: '/hoje',
        tag: 'planned-today',
      }
    },
  },
  {
    key: 'overdue',
    window: [10, 12],
    theme: 'perseveranca',
    evaluate: (ctx) => {
      if (ctx.overdueCount < 2) return null
      return {
        title: 'Não esquece das revisões',
        body: `${ctx.overdueCount} revisões atrasadas. ${ctx.oldestOverdueName} tá esperando há ${ctx.oldestOverdueDays} dias`,
        url: '/assuntos',
        tag: 'overdue',
      }
    },
  },
  {
    key: 'study_suggestion',
    window: [14, 16],
    theme: 'sabedoria',
    evaluate: (ctx) => {
      if (ctx.logsTodayCount > 0) return null
      return {
        title: 'Que tal estudar hoje?',
        body: 'Você ainda não registrou nenhum estudo hoje. Bora?',
        url: '/registrar',
        tag: 'suggestion',
      }
    },
  },
  {
    key: 'streak_risk',
    window: [18, 20],
    theme: 'perseveranca',
    evaluate: (ctx) => {
      if (ctx.streak === 0 || ctx.logsTodayCount > 0) return null
      return {
        title: `Seu streak de ${ctx.streak} dias!`,
        body: 'Ainda dá tempo de manter. Bora?',
        url: '/registrar',
        tag: 'streak-risk',
      }
    },
  },
  {
    key: 'week_summary',
    window: [8, 10],
    theme: 'coragem',
    evaluate: (ctx) => {
      if (!ctx.isMonday) return null
      if (ctx.weekReviews === 0 && ctx.weekPlanned === 0) return null
      return {
        title: 'Sua semana começa',
        body: `${ctx.weekReviews} revisões + ${ctx.weekPlanned} estudos esta semana`,
        url: '/hoje',
        tag: 'week-summary',
      }
    },
  },
  {
    key: 'good_night',
    window: [20, 22],
    theme: 'descanso',
    evaluate: (ctx) => {
      if (ctx.logsTodayCount === 0) return null
      const acc = ctx.questionsDone > 0 ? Math.round((ctx.questionsCorrect / ctx.questionsDone) * 100) : 0
      return {
        title: `Bom descanso, ${ctx.name}`,
        body: `Hoje: ${ctx.questionsDone} questões, ${acc}% acerto`,
        url: '/hoje',
        tag: 'good-night',
      }
    },
  },
]

async function buildContext(today: string): Promise<Context> {
  const sb = getSupabase()

  const [
    { data: userData },
    { data: subjects },
    { data: logs },
    { data: planned },
  ] = await Promise.all([
    sb.from('users').select('display_name, daily_goal, notifications_enabled').eq('id', DEFAULT_USER_ID).single(),
    sb.from('subjects').select('name, next_date').eq('user_id', DEFAULT_USER_ID),
    sb.from('study_logs').select('questions_done, questions_correct').eq('user_id', DEFAULT_USER_ID).eq('logged_on', today),
    sb.from('planned_studies').select('name').eq('user_id', DEFAULT_USER_ID).eq('planned_date', today).eq('done', false),
  ])

  const allSubjects = subjects ?? []
  const reviewsDue = allSubjects.filter((s) => s.next_date === today)
  const overdue = allSubjects
    .filter((s) => s.next_date < today)
    .sort((a, b) => a.next_date.localeCompare(b.next_date))
  const oldestDays = overdue.length > 0
    ? Math.floor((new Date(today + 'T12:00:00').getTime() - new Date(overdue[0].next_date + 'T12:00:00').getTime()) / 86_400_000)
    : 0

  const allLogs = logs ?? []
  const questionsDone = allLogs.reduce((s, l) => s + (l.questions_done ?? 0), 0)
  const questionsCorrect = allLogs.reduce((s, l) => s + (l.questions_correct ?? 0), 0)

  // Streak: count consecutive days backwards from yesterday
  const { data: allLogDates } = await sb
    .from('study_logs')
    .select('logged_on')
    .eq('user_id', DEFAULT_USER_ID)
    .order('logged_on', { ascending: false })
    .limit(400)
  const dateSet = new Set((allLogDates ?? []).map((l) => l.logged_on))
  let streak = 0
  for (let i = 0; i < 365; i++) {
    const d = shiftDate(today, -i)
    if (dateSet.has(d)) streak++
    else if (i > 0) break
  }

  // Week: next 7 days
  const weekEnd = shiftDate(today, 6)
  const weekReviews = allSubjects.filter((s) => s.next_date >= today && s.next_date <= weekEnd).length
  const { count: weekPlannedCount } = await sb
    .from('planned_studies')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', DEFAULT_USER_ID)
    .gte('planned_date', today)
    .lte('planned_date', weekEnd)
    .eq('done', false)

  const dayOfWeek = new Date(today + 'T12:00:00').getDay()

  return {
    today,
    name: userData?.display_name || 'Duda',
    reviewsDue: reviewsDue.length,
    reviewsDueNames: reviewsDue.map((s) => s.name),
    overdueCount: overdue.length,
    oldestOverdueName: overdue[0]?.name ?? '',
    oldestOverdueDays: oldestDays,
    plannedToday: (planned ?? []).map((p) => p.name),
    logsTodayCount: allLogs.length,
    questionsDone,
    questionsCorrect,
    dailyGoal: userData?.daily_goal ?? 30,
    streak,
    weekReviews,
    weekPlanned: weekPlannedCount ?? 0,
    isMonday: dayOfWeek === 1,
  }
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const isTest = new URL(request.url).searchParams.get('test') === 'true'

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:noreply@mr1.vercel.app',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '',
    process.env.VAPID_PRIVATE_KEY || '',
  )

  const subs = await getSubscriptions(DEFAULT_USER_ID)
  if (subs.length === 0) {
    return Response.json({ fired: [], reason: 'no subscriptions' })
  }

  if (isTest) {
    const today = todayBRT()
    const verse = verseByTheme('fe', today)
    const payload: NotifPayload = {
      title: 'Teste MR1',
      body: formatVerse(verse),
      url: '/hoje',
      tag: 'test',
    }
    await sendToAll(subs, payload)
    return Response.json({ fired: ['test'], verse: verse.ref })
  }

  const hour = brtHour()
  const today = todayBRT()
  const ctx = await buildContext(today)

  const fired: string[] = []

  for (const rule of EVENTS) {
    if (!inWindow(hour, rule.window[0], rule.window[1])) continue

    const eventKey = `${rule.key}:${today}`
    if (await wasNotified(DEFAULT_USER_ID, eventKey)) continue

    const payload = rule.evaluate(ctx)
    if (!payload) continue

    const verse = verseByTheme(rule.theme, today)
    payload.body += `\n\n${formatVerse(verse)}`

    await sendToAll(subs, payload)
    await markNotified(DEFAULT_USER_ID, eventKey)
    fired.push(rule.key)
  }

  return Response.json({ fired, hour, today })
}

async function sendToAll(subs: Array<{ endpoint: string; keys: { p256dh: string; auth: string } }>, payload: NotifPayload) {
  const body = JSON.stringify(payload)
  await Promise.allSettled(
    subs.map((sub) =>
      webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        body,
      )
    ),
  )
}
