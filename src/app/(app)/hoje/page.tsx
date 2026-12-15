"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { BottomSheet } from "@/components/mr1/bottom-sheet"
import { Dial } from "@/components/mr1/dial"
import { BandTag } from "@/components/mr1/band-tag"
import { stepName } from "@/components/mr1/timeline"
import { getSubjects, getTrackedLessonIds, getDailyGoal, setDailyGoal as saveDailyGoal, getQuestionsOnDate, lastLogOf, statusOf } from "@/lib/db/subjects"
import { getGradeLessons, getGradeLessonCount, getNextSuggestions } from "@/lib/db/grade-lessons"
import { Search } from "lucide-react"
import { getPlannedForDate, markPlannedDone, planStudy, type PlannedStudy } from "@/lib/db/planned-studies"
import { CalendarPlus } from "lucide-react"
import type { GradeLesson } from "@/lib/types"
import { FALLBACK_NAME, getDisplayName, getRule } from "@/lib/db/rule"
import { bandIndex, DEFAULT_RULE, type Rule } from "@/lib/engine/review-rule"
import type { Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { useToday } from "@/lib/use-today"
import {
  dayMonth,
  dayNumber,
  daysUntil,
  fromISO,
  longDate,
  plural,
  shiftISO,
  todayISO,
  weekdayShort,
} from "@/lib/dates"

const GREETINGS = [
  "Que bom te ver por aqui.",
  "Bom te encontrar de novo.",
  "Vamos ao que interessa.",
  "Hoje tem bloco para fazer.",
  "Um assunto de cada vez.",
  "Pronta quando você estiver.",
  "Seu estudo te esperou.",
]

export default function HojePage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [name, setName] = useState(FALLBACK_NAME)
  const [gradeTotal, setGradeTotal] = useState(0)
  const [day, setDay] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<GradeLesson[]>([])
  const [plannedToday, setPlannedToday] = useState<PlannedStudy[]>([])
  const [dailyGoal, setDailyGoal] = useState(30)
  const [editingGoal, setEditingGoal] = useState(false)
  const [planSheet, setPlanSheet] = useState(false)
  const [planningLesson, setPlanningLesson] = useState<GradeLesson | null>(null)
  const [planDate, setPlanDate] = useState("")
  const [planSearch, setPlanSearch] = useState("")
  const [planSaving, setPlanSaving] = useState(false)
  const [allLessons, setAllLessons] = useState<GradeLesson[]>([])
  const [trackedIds, setTrackedIds] = useState<string[]>([])
  const [questionsToday, setQuestionsToday] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const clientToday = useToday()

  const fetchAll = useCallback(
    () => Promise.all([getSubjects(), getRule(), getDisplayName(), getGradeLessonCount(), getTrackedLessonIds()]),
    [],
  )

  useEffect(() => {
    let active = true
    fetchAll()
      .then(async ([list, currentRule, displayName, total, trackedIds]) => {
        if (!active) return
        setSubjects(list)
        setRule(currentRule)
        setName(displayName)
        setGradeTotal(total)
        // Fetch daily goal + today's questions + planned
        const todayStr = new Date().toISOString().slice(0, 10)
        const [goal, qToday, todayPlanned] = await Promise.all([
          getDailyGoal(),
          getQuestionsOnDate(todayStr),
          getPlannedForDate(todayStr),
        ])
        if (active) { setDailyGoal(goal); setQuestionsToday(qToday); setPlannedToday(todayPlanned) }
        const [next, lessons] = await Promise.all([getNextSuggestions(trackedIds, 3), getGradeLessons()])
        if (active) { setSuggestions(next); setAllLessons(lessons); setTrackedIds(trackedIds) }
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (!active) return
        setError(errorMessage(e))
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchAll])

  // Refetch planned studies when selected day changes
  useEffect(() => {
    if (!clientToday) return
    const targetDate = day ?? clientToday
    getPlannedForDate(targetDate).then(setPlannedToday).catch(() => {})
  }, [day, clientToday])

  const today = clientToday

  const onTime = useMemo(
    () => (today ? subjects.filter((s) => statusOf(s, today) === "hoje") : []),
    [subjects, today],
  )
  const waiting = useMemo(
    () => (today ? subjects.filter((s) => statusOf(s, today) === "espera") : []),
    [subjects, today],
  )

  const week = useMemo(
    () => (today ? Array.from({ length: 7 }, (_, i) => shiftISO(today, i)) : []),
    [today],
  )
  const onDate = useCallback(
    (iso: string) => subjects.filter((s) => s.next_date === iso),
    [subjects],
  )
  const weekCount = useMemo(
    () => week.reduce((sum, iso) => sum + onDate(iso).length, 0),
    [week, onDate],
  )

  const tracked = subjects.filter((s) => s.source === "grade").length
  const registros = subjects.reduce((sum, s) => sum + (s.logs?.length ?? 0), 0)
  const accuracies = subjects.flatMap((s) => (s.logs ?? []).map((l) => l.accuracy))
  const average = accuracies.length
    ? Math.round(accuracies.reduce((a, b) => a + b, 0) / accuracies.length)
    : 0
  const onTrack = subjects.length
    ? Math.round(((subjects.length - waiting.length) / subjects.length) * 100)
    : 100

  // Streak: consecutive days with at least one log (counting backwards from today)
  const streak = useMemo(() => {
    if (!today) return 0
    const allDates = new Set(
      subjects.flatMap((s) => (s.logs ?? []).map((l) => l.logged_on))
    )
    let count = 0
    for (let i = 0; i < 365; i++) {
      const d = shiftISO(today, -i)
      if (allDates.has(d)) count++
      else if (i > 0) break // allow today to not have a log yet
    }
    return count
  }, [subjects, today])

  // Last 7 days accuracy for spark line
  const recentAccuracy = useMemo(() => {
    if (!today) return []
    const last7 = Array.from({ length: 7 }, (_, i) => shiftISO(today, -(6 - i)))
    return last7.map((d) => {
      const dayLogs = subjects.flatMap((s) => (s.logs ?? []).filter((l) => l.logged_on === d))
      if (dayLogs.length === 0) return null
      return Math.round(dayLogs.reduce((s, l) => s + l.accuracy, 0) / dayLogs.length)
    })
  }, [subjects, today])


  if (error) return <LoadError message={error} />
  if (loading || !today)
    return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  const greeting = GREETINGS[fromISO(today).getDate() % GREETINGS.length]
  const selected = day ?? today
  const selectedList = day ? onDate(day) : onTime

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[27px] font-semibold tracking-[-0.03em]">Oi, {name}</h1>
        <p className="mt-0.5 text-[15px]">{greeting}</p>
        <p className="mt-1 text-xs text-muted">{longDate(today)}</p>
      </header>

      {/* Daily focus card — meta + streak only */}
      <section className="panel p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-[13px] font-semibold">Questões hoje</span>
              <button
                onClick={() => setEditingGoal(true)}
                className={`mono text-xs font-semibold active:opacity-70 ${questionsToday >= dailyGoal ? "text-trace" : "text-muted"}`}
              >
                {questionsToday} de {dailyGoal}
              </button>
            </div>
            <div className="h-[5px] overflow-hidden rounded-full bg-line">
              <i
                className="block h-full rounded-full transition-all"
                style={{
                  width: `${dailyGoal ? Math.min(100, Math.round((questionsToday / dailyGoal) * 100)) : 0}%`,
                  background: questionsToday >= dailyGoal ? "var(--trace)" : "var(--muted)",
                }}
              />
            </div>
            {questionsToday >= dailyGoal && dailyGoal > 0 && (
              <span className="animate-rise mt-1.5 inline-block rounded-full bg-trace-soft px-2 py-0.5 text-[10px] font-semibold text-trace">
                Meta batida!
              </span>
            )}
          </div>
          {/* Streak */}
          <div className="flex flex-col items-center ml-4 min-w-[48px]">
            <span className="flex items-center gap-0.5">
              <span className={`mono text-[22px] font-semibold tracking-[-0.03em] ${streak > 0 ? "text-trace" : ""}`}>
                {streak}
              </span>
              {streak > 0 && <Flame streak={streak} />}
            </span>
            <span className="text-[10px] text-muted">dias seguidos</span>
          </div>
        </div>

        {/* Accuracy last 7 days — with labels */}
        {recentAccuracy.some((v) => v !== null) && (
          <div className="mt-3 pt-3 border-t border-line">
            <p className="text-[10px] font-semibold text-muted mb-2">Acerto por dia</p>
            <div className="flex items-end gap-1 h-[32px]">
              {recentAccuracy.map((val, i) => (
                <div key={i} className="flex-1 flex flex-col items-center">
                  {val !== null && (
                    <span className="mono text-[8px] font-semibold text-muted mb-0.5">{val}%</span>
                  )}
                  <div
                    className="w-full rounded-sm"
                    style={{
                      height: val !== null ? `${Math.max(4, (val / 100) * 20)}px` : "2px",
                      background: val !== null
                        ? val >= 80 ? "var(--trace)" : val >= 60 ? "var(--hold)" : "var(--down)"
                        : "var(--line)",
                      opacity: val !== null ? 1 : 0.25,
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-1 mt-1">
              {recentAccuracy.map((_, i) => (
                <span key={i} className="flex-1 text-center text-[8px] text-muted">
                  {weekdayShort(shiftISO(today!, -(6 - i)))}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section id="dia">
        <div className="mb-2.5 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            {day ? `Programadas para ${weekdayShort(day)}, ${dayMonth(day)}` : "Programadas para hoje"}
            <span className="mono ml-1.5 font-normal normal-case tracking-normal">
              {selectedList.length}
            </span>
          </p>
          {day && (
            <button type="button" className="text-xs font-semibold text-trace" onClick={() => setDay(null)}>
              Voltar para hoje
            </button>
          )}
        </div>
        {selectedList.length === 0 ? (
          <p className="panel p-4 text-[13px] text-muted">
            Nada marcado para {selected === today ? "hoje" : "este dia"}. Você pode registrar um
            estudo novo quando quiser.
          </p>
        ) : (
          <div className="panel overflow-hidden">
            {selectedList.map((s, i) => (
              <SubjectRow key={s.id} subject={s} rule={rule} divider={i > 0} today={today} />
            ))}
          </div>
        )}
      </section>

      {waiting.length > 0 && (
        <section>
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Assuntos para revisar
            <span className="mono ml-1.5 font-normal normal-case tracking-normal">{waiting.length}</span>
          </p>
          <div className="panel overflow-hidden">
            {waiting.map((s, i) => (
              <SubjectRow key={s.id} subject={s} rule={rule} divider={i > 0} today={today} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Minha semana
          </p>
          <Link href="/calendario" className="text-xs font-semibold text-trace">Ver mês</Link>
        </div>
        <div className="flex gap-1.5">
          {week.map((iso) => {
            const count = onDate(iso).length
            const active = (day ?? today) === iso
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setDay(iso === today ? null : iso === day ? null : iso)}
                aria-pressed={active}
                className={`flex flex-1 flex-col items-center gap-1 rounded-xl border py-2 ${
                  active ? "border-ink bg-surface" : "border-line bg-surface/60"
                }`}
              >
                <span className="text-[10px] text-muted">{weekdayShort(iso)}</span>
                <span className="mono text-[15px] font-semibold">{dayNumber(iso)}</span>
                <span
                  className={`h-1 w-1 rounded-full ${count ? "bg-trace" : "bg-transparent"}`}
                  aria-hidden
                />
              </button>
            )
          })}
        </div>
      </section>

      {/* Planned studies for today */}
      {plannedToday.length > 0 && (
        <section>
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            {day ? `Programado para ${weekdayShort(day)}, ${dayMonth(day)}` : "Programado para hoje"}
          </p>
          <div className="panel overflow-hidden">
            {plannedToday.map((p, i) => (
              <div key={p.id} className={`flex items-center gap-3 px-4 py-3.5 ${i > 0 ? "hairline" : ""}`}>
                <Link
                  href={`/registrar${p.grade_lesson_id ? `?lesson=${p.grade_lesson_id}` : ""}`}
                  className="flex-1 min-w-0"
                >
                  <p className="text-[14px] font-semibold leading-tight">{p.name}</p>
                  <span className="text-[11px] text-trace">Toque para registrar</span>
                </Link>
                <button
                  onClick={async () => {
                    await markPlannedDone(p.id)
                    setPlannedToday(prev => prev.filter(x => x.id !== p.id))
                  }}
                  className="text-[11px] text-muted active:scale-95"
                >
                  Dispensar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Suggestions + schedule button */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Sugestão de estudo
          </p>
          <button
            onClick={() => { setPlanningLesson(null); setPlanDate(""); setPlanSearch(""); setPlanSheet(true) }}
            className="flex items-center gap-1 text-xs font-semibold text-trace active:scale-95"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Programar
          </button>
        </div>
        {suggestions.length > 0 && (
          <div className="panel overflow-hidden">
            {suggestions.map((lesson, i) => (
              <Link
                key={lesson.id}
                href={`/registrar?lesson=${lesson.id}`}
                className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "hairline" : ""}`}
              >
                <span className="mono w-5 text-right text-[11px] text-muted shrink-0">
                  {lesson.sort_order}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] leading-tight">{lesson.name}</p>
                  <span className="text-[11px] text-muted">{lesson.big_area}</span>
                </div>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    lesson.category === "essential"
                      ? "bg-down-soft text-down"
                      : lesson.category === "important"
                        ? "bg-hold-soft text-hold"
                        : "bg-space-soft text-space"
                  }`}
                >
                  {lesson.category === "essential" ? "Essencial" : lesson.category === "important" ? "Importante" : "Complementar"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {planSheet && (
        <BottomSheet title="Programar estudo" onClose={() => { setPlanSheet(false); setPlanningLesson(null) }}>
          {/* Step 1: pick lesson (or already picked) */}
          {planningLesson ? (
            <div className="mb-4">
              <button
                onClick={() => setPlanningLesson(null)}
                className="panel flex w-full items-center gap-3 p-3 text-left"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold truncate">{planningLesson.name}</p>
                  <p className="text-[11px] text-muted">{planningLesson.big_area}</p>
                </div>
                <span className="text-[11px] text-trace">Trocar</span>
              </button>

              <label className="panel flex items-center justify-between px-4 py-3 mt-2 cursor-pointer">
                <span className="text-[13px]">Data</span>
                <input
                  type="date"
                  value={planDate}
                  min={todayISO()}
                  onChange={e => setPlanDate(e.target.value)}
                  className="text-[13px] font-semibold bg-transparent border-none text-right cursor-pointer"
                />
              </label>

              <button
                onClick={async () => {
                  if (!planDate) return
                  setPlanSaving(true)
                  await planStudy({ gradeLessonId: planningLesson.id, name: planningLesson.name, plannedDate: planDate })
                  setPlanSheet(false)
                  setPlanningLesson(null)
                  setPlanDate("")
                  setPlanSaving(false)
                }}
                disabled={!planDate || planSaving}
                className="mt-3 w-full rounded-xl bg-trace py-3 text-[15px] font-semibold text-white disabled:opacity-40 active:scale-[0.98]"
              >
                Programar
              </button>
            </div>
          ) : (
            <div>
              <p className="text-[13px] text-muted mb-3">Escolha a aula que quer programar.</p>
              <label className="panel flex items-center gap-2.5 px-3.5 py-2.5 mb-3">
                <Search className="h-4 w-4 shrink-0 text-muted" />
                <input
                  value={planSearch}
                  onChange={e => setPlanSearch(e.target.value)}
                  placeholder="Buscar aula da grade"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
                />
              </label>
              <div className="max-h-[40vh] overflow-y-auto panel overflow-hidden">
                {allLessons
                  .filter(l => !planSearch || l.name.toLowerCase().includes(planSearch.toLowerCase()) || l.big_area.toLowerCase().includes(planSearch.toLowerCase()))
                  .slice(0, 20)
                  .map((lesson, i) => {
                    const done = trackedIds.includes(lesson.id)
                    return (
                      <button
                        key={lesson.id}
                        onClick={() => { setPlanningLesson(lesson); setPlanSearch("") }}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left ${i > 0 ? "hairline" : ""} ${done ? "opacity-40" : ""}`}
                      >
                        <span className="mono w-5 text-right text-[10px] text-muted shrink-0">{lesson.sort_order}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-[13px] leading-tight truncate ${done ? "line-through" : ""}`}>{lesson.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-muted">{lesson.big_area}</span>
                            <span className={`rounded-full px-1 py-0 text-[9px] font-medium ${
                              lesson.category === "essential" ? "bg-down-soft text-down"
                                : lesson.category === "important" ? "bg-hold-soft text-hold"
                                : "bg-space-soft text-space"
                            }`}>
                              {lesson.category === "essential" ? "Essencial" : lesson.category === "important" ? "Importante" : "Compl."}
                            </span>
                          </div>
                        </div>
                      </button>
                    )
                  })}
              </div>
            </div>
          )}
        </BottomSheet>
      )}

      {editingGoal && (
        <BottomSheet title="Meta diária" onClose={async () => { setEditingGoal(false); await saveDailyGoal(dailyGoal) }}>
          <p className="text-[13px] text-muted mb-4">Quantas questões por dia você quer fazer?</p>
          <Dial
            label="Questões por dia"
            value={dailyGoal}
            onChange={(d) => setDailyGoal(Math.max(5, Math.min(200, dailyGoal + d * 5)))}
          />
          <button
            type="button"
            onClick={async () => { setEditingGoal(false); await saveDailyGoal(dailyGoal) }}
            className="mt-6 w-full rounded-xl bg-trace py-3 text-[15px] font-semibold text-white active:scale-[0.98]"
          >
            Salvar
          </button>
        </BottomSheet>
      )}
    </div>
  )
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span
        className={`mono text-[19px] font-semibold tracking-[-0.03em] ${accent ? "text-trace" : ""}`}
      >
        {value}
      </span>
      <span className="text-[11px] text-muted">{label}</span>
    </div>
  )
}

function Flame({ streak }: { streak: number }) {
  const size = streak >= 14 ? 24 : streak >= 7 ? 22 : 20
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* Outer flame — red/orange */}
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0 animate-flame-outer">
        <defs>
          <linearGradient id="fo" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FF4500" />
            <stop offset="50%" stopColor="#FF6B00" />
            <stop offset="100%" stopColor="#FFA500" />
          </linearGradient>
        </defs>
        <path
          d="M16 2c-1 5-5 7-5 13a5 5 0 0 0 10 0c0-3-2-4.5-3-6-1 2-2 3-2 3s1-4 0-10z"
          fill="url(#fo)"
        />
      </svg>
      {/* Middle flame — bright orange */}
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0 animate-flame-mid">
        <defs>
          <linearGradient id="fm" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FF6B00" />
            <stop offset="100%" stopColor="#FFD700" />
          </linearGradient>
        </defs>
        <path
          d="M16 8c-0.5 3-3 5-3 9a3 3 0 0 0 6 0c0-2-1-2.5-1.5-3.5-.5 1-1.5 2-1.5 2s0.5-3 0-7.5z"
          fill="url(#fm)"
        />
      </svg>
      {/* Inner flame — yellow/white core */}
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0 animate-flame-inner">
        <defs>
          <linearGradient id="fi" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FFD700" />
            <stop offset="100%" stopColor="#FFFACD" />
          </linearGradient>
        </defs>
        <path
          d="M16 14c0 2-1.5 3-1.5 5a1.5 1.5 0 0 0 3 0c0-1-.5-1.5-1-2.5-.2.5-.5 1-.5 1s.3-1.5 0-3.5z"
          fill="url(#fi)"
        />
      </svg>
    </div>
  )
}

function SubjectRow({ subject, rule, divider, today }: { subject: Subject; rule: Rule; divider: boolean; today: string }) {
  const last = lastLogOf(subject)
  const days = daysUntil(subject.next_date)
  const doneToday = (subject.logs ?? []).some(l => l.logged_on === today)
  return (
    <Link
      href={doneToday ? `/assuntos/${subject.id}` : `/registrar?assunto=${subject.id}`}
      className={`flex items-center gap-3 px-4 py-3.5 ${divider ? "hairline" : ""} ${doneToday ? "opacity-50" : ""}`}
    >
      {doneToday && (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-trace">
          <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 10.5l2.5 2.5 5.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-semibold tracking-[-0.015em] ${doneToday ? "line-through" : ""}`}>
          {subject.name}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">
          {doneToday
            ? "Feito hoje"
            : [
                stepName(subject.step),
                days < 0 ? "em espera" : `volta ${dayMonth(subject.next_date)}`,
                `${rule.questions} questões`,
              ].join(", ")
          }
        </span>
      </span>
      {last && <BandTag index={bandIndex(rule.level, last.accuracy)}>{last.accuracy}%</BandTag>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  )
}
