"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { CalendarClock, ChevronRight, Eye, MoreHorizontal, Trash2 } from "lucide-react"
import { BottomSheet } from "@/components/mr1/bottom-sheet"
import { BandTag } from "@/components/mr1/band-tag"
import { getSubjects, getTrackedLessonIds, getDailyGoal, getQuestionsOnDate, lastLogOf, moveReviewDate, statusOf } from "@/lib/db/subjects"
import { getGradeLessons, getNextSuggestions } from "@/lib/db/grade-lessons"
import { Search } from "lucide-react"
import { getPlannedStudies, markPlannedDone, deletePlanned, updatePlanned, planStudy, type PlannedStudy } from "@/lib/db/planned-studies"
import { CalendarPlus } from "lucide-react"
import type { GradeLesson } from "@/lib/types"
import { FALLBACK_NAME, getDisplayName, getRule, getExamDates, type ExamDate } from "@/lib/db/rule"
import { bandIndex, DEFAULT_RULE, type Rule } from "@/lib/engine/review-rule"
import type { Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { playCheck } from "@/lib/sounds"
import { notifyLocal } from "@/lib/notifications"
import { verseByTheme, formatVerse } from "@/lib/verses"
import { useToday } from "@/lib/use-today"
import {
  dayMonth,
  daysUntil,
  longDate,
  shiftISO,
  todayISO,
  weekdayShort,
} from "@/lib/dates"

export default function HojePage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [name, setName] = useState(FALLBACK_NAME)
  const [suggestions, setSuggestions] = useState<GradeLesson[]>([])
  const [allPlanned, setAllPlanned] = useState<PlannedStudy[]>([])
  const [dailyGoal, setDailyGoal] = useState(30)
  const [planSheet, setPlanSheet] = useState(false)
  const [planningLesson, setPlanningLesson] = useState<GradeLesson | null>(null)
  const [planDate, setPlanDate] = useState("")
  const [planSearch, setPlanSearch] = useState("")
  const [planSaving, setPlanSaving] = useState(false)
  const [allLessons, setAllLessons] = useState<GradeLesson[]>([])
  const [trackedIds, setTrackedIds] = useState<string[]>([])
  const [questionsToday, setQuestionsToday] = useState(0)
  const [chartDay, setChartDay] = useState<string | null>(null)
  const [showDayDetail, setShowDayDetail] = useState(false)
  const [editingPlanned, setEditingPlanned] = useState<string | null>(null)
  const [editPlannedDate, setEditPlannedDate] = useState("")
  const [examDates, setExamDates] = useState<ExamDate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const clientToday = useToday()

  const fetchAll = useCallback(
    () => Promise.all([getSubjects(), getRule(), getDisplayName(), getTrackedLessonIds(), getExamDates()]),
    [],
  )

  useEffect(() => {
    let active = true
    fetchAll()
      .then(async ([list, currentRule, displayName, trackedIds, exams]) => {
        if (!active) return
        setSubjects(list)
        setRule(currentRule)
        setName(displayName)
        setExamDates(exams)
        // Fetch daily goal + today's questions + all planned studies
        const todayStr = todayISO()
        const [goal, qToday, planned] = await Promise.all([
          getDailyGoal(),
          getQuestionsOnDate(todayStr),
          getPlannedStudies(),
        ])
        if (active) { setDailyGoal(goal); setQuestionsToday(qToday); setAllPlanned(planned) }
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

  const [metaNotified, setMetaNotified] = useState(false)

  useEffect(() => {
    if (metaNotified || questionsToday < dailyGoal || dailyGoal === 0) return
    setMetaNotified(true)
    const v = verseByTheme('conquista', todayISO())
    notifyLocal('Meta batida!', `${questionsToday} questões hoje!\n\n${formatVerse(v)}`)
  }, [questionsToday, dailyGoal, metaNotified])

  const today = clientToday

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

  // Last 7 days accuracy — group by subject to avoid inflating from duplicate logs
  const recentAccuracy = useMemo(() => {
    if (!today) return []
    const last7 = Array.from({ length: 7 }, (_, i) => shiftISO(today, -(6 - i)))
    return last7.map((d) => {
      // Group by subject: take weighted average (total correct / total done)
      let totalDone = 0
      let totalCorrect = 0
      for (const s of subjects) {
        for (const l of s.logs ?? []) {
          if (l.logged_on === d) {
            totalDone += l.questions_done
            totalCorrect += l.questions_correct
          }
        }
      }
      if (totalDone === 0) return null
      return Math.round((totalCorrect / totalDone) * 100)
    })
  }, [subjects, today])

  const activeDay = chartDay ?? today ?? ""
  const dayDetailLogs = useMemo(() => {
    if (!activeDay) return []
    return subjects.flatMap((s) =>
      (s.logs ?? [])
        .filter((l) => l.logged_on === activeDay)
        .map((l) => ({ ...l, subjectName: s.name, subjectId: s.id })),
    )
  }, [subjects, activeDay])
  // Group by subject to consolidate duplicate logs
  const dayBySubject = useMemo(() => {
    const map = new Map<string, { name: string; done: number; correct: number; accuracy: number; count: number }>()
    for (const l of dayDetailLogs) {
      const existing = map.get(l.subjectId)
      if (existing) {
        existing.done += l.questions_done
        existing.correct += l.questions_correct
        existing.count += 1
        existing.accuracy = existing.done > 0 ? Math.round((existing.correct / existing.done) * 100) : 0
      } else {
        map.set(l.subjectId, {
          name: l.subjectName,
          done: l.questions_done,
          correct: l.questions_correct,
          accuracy: l.questions_done > 0 ? Math.round((l.questions_correct / l.questions_done) * 100) : 0,
          count: 1,
        })
      }
    }
    return [...map.values()].sort((a, b) => b.done - a.done)
  }, [dayDetailLogs])
  const dayQuestions = dayDetailLogs.reduce((s, l) => s + l.questions_done, 0)
  const dayCorrect = dayDetailLogs.reduce((s, l) => s + l.questions_correct, 0)

  const weekReviews = useMemo(() => {
    if (!today) return []
    const weekEnd = shiftISO(today, 6)
    return subjects
      .filter((s) => s.next_date >= today && s.next_date <= weekEnd)
      .sort((a, b) => a.next_date.localeCompare(b.next_date))
  }, [subjects, today])

  // Performance by big area
  const areaPerformance = useMemo(() => {
    const map = new Map<string, { done: number; correct: number }>()
    for (const s of subjects) {
      const area = s.big_area || 'Outros'
      for (const l of s.logs ?? []) {
        const existing = map.get(area)
        if (existing) {
          existing.done += l.questions_done
          existing.correct += l.questions_correct
        } else {
          map.set(area, { done: l.questions_done, correct: l.questions_correct })
        }
      }
    }
    return [...map.entries()]
      .map(([area, { done, correct }]) => ({
        area,
        done,
        correct,
        accuracy: done > 0 ? Math.round((correct / done) * 100) : 0,
      }))
      .sort((a, b) => b.done - a.done)
  }, [subjects])

  // Upcoming exams with countdown
  const upcomingExams = useMemo(() => {
    if (!today) return []
    return examDates
      .map((e) => ({ ...e, days: daysUntil(e.date, today) }))
      .filter((e) => e.days >= 0)
      .sort((a, b) => a.days - b.days)
  }, [examDates, today])

  // Unified week: reviews + planned studies, sorted by date
  type WeekItem = { kind: "revisao"; date: string; subject: Subject } | { kind: "estudo"; date: string; planned: PlannedStudy }
  const weekItems = useMemo((): WeekItem[] => {
    if (!today) return []
    const weekEnd = shiftISO(today, 6)
    const items: WeekItem[] = [
      ...weekReviews.map((s): WeekItem => ({ kind: "revisao", date: s.next_date, subject: s })),
      ...allPlanned
        .filter((p) => p.planned_date >= today && p.planned_date <= weekEnd)
        .map((p): WeekItem => ({ kind: "estudo", date: p.planned_date, planned: p })),
    ]
    return items.sort((a, b) => a.date.localeCompare(b.date))
  }, [today, weekReviews, allPlanned])

  if (error) return <LoadError message={error} />
  if (loading || !today)
    return (
      <div className="flex flex-col gap-5 pt-2">
        <div className="h-10 w-40 rounded-lg bg-line animate-pulse" />
        <div className="panel p-4 space-y-3">
          <div className="h-4 w-32 rounded bg-line animate-pulse" />
          <div className="h-1.5 rounded-full bg-line animate-pulse" />
          <div className="h-[44px] rounded bg-line/50 animate-pulse" />
        </div>
        <div className="panel p-4 h-20 rounded-card bg-line/30 animate-pulse" />
      </div>
    )

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Oi, {name}</h1>
        <p className="mt-1 text-[13px] text-muted">{longDate(today)}</p>
      </header>

      {/* Exam countdown */}
      {upcomingExams.length > 0 && (
        <div className="flex gap-2">
          {upcomingExams.map((exam) => (
            <div key={exam.name} className="panel flex-1 p-3 text-center">
              <span className="mono text-[22px] font-semibold tracking-[-0.03em]">{exam.days}</span>
              <span className="block text-[10px] text-muted mt-0.5">dias para {exam.name}</span>
            </div>
          ))}
        </div>
      )}

      {/* Daily focus card — meta + streak only */}
      <section className="panel p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-[13px] font-semibold">
                {chartDay ? `Questões de ${dayMonth(chartDay)}` : "Questões hoje"}
              </span>
              <div className="flex items-center gap-2">
                {dayQuestions > 0 && (
                  <button
                    onClick={() => setShowDayDetail(true)}
                    className="text-muted active:opacity-70"
                    aria-label="Ver detalhes"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                )}
                <Link
                  href="/regua"
                  className={`mono text-xs font-semibold active:opacity-70 ${(chartDay ? dayQuestions : questionsToday) >= dailyGoal ? "text-trace" : "text-muted"}`}
                >
                  {chartDay ? dayQuestions : questionsToday} de {dailyGoal}
                </Link>
              </div>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <i
                className="block h-full rounded-full transition-all"
                style={{
                  width: `${dailyGoal ? Math.min(100, Math.round(((chartDay ? dayQuestions : questionsToday) / dailyGoal) * 100)) : 0}%`,
                  background: (chartDay ? dayQuestions : questionsToday) >= dailyGoal ? "var(--trace)" : "var(--muted)",
                }}
              />
            </div>
            {!chartDay && questionsToday >= dailyGoal && dailyGoal > 0 && (
              <span className="animate-rise mt-1.5 inline-block rounded-full bg-trace-soft px-2 py-0.5 text-[10px] font-semibold text-trace">
                Meta batida!
              </span>
            )}
            {chartDay && (
              <button
                onClick={() => setChartDay(null)}
                className="mt-1.5 text-[11px] font-semibold text-trace"
              >
                Voltar para hoje
              </button>
            )}
          </div>
          {/* Streak */}
          <div className="flex flex-col items-center ml-4 min-w-[48px]">
            <span className="flex items-center gap-0.5">
              <span className={`mono text-[20px] font-semibold tracking-[-0.03em] ${streak > 0 ? "text-trace" : ""}`}>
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
            <p className="text-[11px] font-semibold text-muted mb-2">Acerto por dia</p>
            <div className="flex items-end gap-1.5 h-[44px]">
              {recentAccuracy.map((val, i) => {
                const barDay = shiftISO(today!, -(6 - i))
                const isActive = chartDay === barDay
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setChartDay(barDay === today ? null : isActive ? null : barDay)}
                    className={`flex-1 flex flex-col items-center justify-end rounded-md py-1 ${isActive ? "bg-trace-soft" : ""}`}
                  >
                    {val !== null && (
                      <span className={`mono text-[10px] font-semibold mb-1 ${isActive ? "text-trace" : "text-muted"}`}>{val}%</span>
                    )}
                    <div
                      className="w-full rounded-sm"
                      style={{
                        height: val !== null ? `${Math.max(4, (val / 100) * 24)}px` : "2px",
                        background: val !== null
                          ? val >= 80 ? "var(--trace)" : val >= 60 ? "var(--hold)" : "var(--down)"
                          : "var(--line)",
                        opacity: val !== null ? 1 : 0.25,
                      }}
                    />
                  </button>
                )
              })}
            </div>
            <div className="flex gap-1.5 mt-1.5">
              {recentAccuracy.map((_, i) => {
                const barDay = shiftISO(today!, -(6 - i))
                const isActive = chartDay === barDay
                return (
                  <span key={i} className={`flex-1 text-center text-[10px] ${isActive ? "font-bold text-trace" : "text-muted"}`}>
                    {weekdayShort(barDay)}
                  </span>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* Desempenho por área */}
      {areaPerformance.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              Desempenho por área
            </p>
            <Link href="/desempenho" className="text-xs font-semibold text-trace">Ver tudo</Link>
          </div>
          <div className="panel p-4">
            <div className="flex flex-col gap-3">
              {areaPerformance.map(({ area, accuracy, done }) => (
                <div key={area}>
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-[12px] font-semibold truncate max-w-[60%]">{area}</span>
                    <span className="mono text-[11px] text-muted">{accuracy}% · {done}q</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line">
                    <i
                      className="block h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, accuracy)}%`,
                        background: accuracy >= 80 ? "var(--trace)" : accuracy >= 60 ? "var(--hold)" : "var(--down)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Minha semana — unified reviews + planned studies */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Minha semana
            <span className="mono ml-1.5 font-normal normal-case tracking-normal">
              {weekItems.length}
            </span>
          </p>
          <Link href="/calendario" className="text-xs font-semibold text-trace">Ver mês</Link>
        </div>

        {weekItems.length === 0 ? (
          <p className="panel p-4 text-[13px] text-muted">
            Nada marcado para esta semana.{" "}
            <Link href="/grade" className="font-semibold text-trace">Programar pela grade</Link>
          </p>
        ) : (
          <div className="panel overflow-hidden">
            {weekItems.map((item, i) => {
              if (item.kind === "revisao") {
                return (
                  <WeekReviewRow
                    key={item.subject.id}
                    subject={item.subject}
                    rule={rule}
                    divider={i > 0}
                    today={today}
                    onPostpone={async (id, newDate) => {
                      await moveReviewDate(id, newDate)
                      setSubjects((prev) => prev.map((x) => (x.id === id ? { ...x, next_date: newDate } : x)))
                    }}
                  />
                )
              }
              const p = item.planned
              const isEditingP = editingPlanned === p.id
              return (
                <div key={p.id} className={`px-4 py-3.5 transition-opacity duration-300 ${i > 0 ? "hairline" : ""} ${p.done ? "opacity-50" : ""}`}>
                  <div className="flex items-center gap-3">
                    {p.done ? (
                      <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-trace">
                        <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
                        <path d="M6 10.5l2.5 2.5 5.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-hold shrink-0" />
                    )}
                    <Link
                      href={p.done ? "#" : `/registrar${p.grade_lesson_id ? `?lesson=${p.grade_lesson_id}` : ""}`}
                      className="flex-1 min-w-0"
                    >
                      <span className={`block text-[15px] font-semibold truncate ${p.done ? "line-through" : ""}`}>{p.name}</span>
                      <span className={`text-[11px] ${p.done ? "text-muted" : "text-hold"}`}>
                        {p.done
                          ? "Feito hoje"
                          : `Estudo · ${weekdayShort(p.planned_date)} ${dayMonth(p.planned_date)}`}
                      </span>
                    </Link>
                    {!p.done && (
                      <>
                        <button
                          onClick={async () => {
                            await markPlannedDone(p.id)
                            setAllPlanned((prev) => prev.map((x) => x.id === p.id ? { ...x, done: true } : x))
                            playCheck()
                          }}
                          className="text-[11px] text-muted active:scale-95"
                        >
                          Feito
                        </button>
                        <button
                          onClick={() => { setEditingPlanned(isEditingP ? null : p.id); setEditPlannedDate(p.planned_date) }}
                          className="p-1 text-muted active:scale-95"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                  {isEditingP && (
                    <div className="mt-2 flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 text-muted shrink-0" />
                      <input
                        type="date"
                        value={editPlannedDate}
                        onChange={(e) => setEditPlannedDate(e.target.value)}
                        className="flex-1 text-[13px] bg-transparent border border-line rounded-lg px-2 py-1.5"
                      />
                      <button
                        onClick={async () => {
                          if (!editPlannedDate) return
                          const updated = await updatePlanned(p.id, { planned_date: editPlannedDate })
                          setAllPlanned((prev) => prev.map((x) => x.id === p.id ? updated : x))
                          setEditingPlanned(null)
                        }}
                        disabled={!editPlannedDate}
                        className="text-[12px] font-semibold text-white bg-trace rounded-lg px-3 py-1.5 disabled:opacity-40 active:scale-95"
                      >
                        OK
                      </button>
                      <button
                        onClick={async () => {
                          if (!confirm("Excluir este estudo programado?")) return
                          await deletePlanned(p.id)
                          setAllPlanned((prev) => prev.filter((x) => x.id !== p.id))
                          setEditingPlanned(null)
                        }}
                        className="p-1.5 text-down active:scale-95"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Suggestions + schedule button */}
      <section>
        <div className="mb-3 flex items-center justify-between">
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
                  const newPlan = await planStudy({ gradeLessonId: planningLesson.id, name: planningLesson.name, plannedDate: planDate })
                  setAllPlanned(prev => [...prev, newPlan])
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

      {showDayDetail && (
        <BottomSheet
          title={chartDay ? `Questões de ${dayMonth(chartDay)}` : "Questões de hoje"}
          onClose={() => setShowDayDetail(false)}
        >
          {dayBySubject.length === 0 ? (
            <p className="text-[13px] text-muted py-4">Nenhuma questão registrada neste dia.</p>
          ) : (
            <>
              <div className="flex items-baseline gap-3 mb-4">
                <span className="mono text-[28px] font-semibold">{dayQuestions}</span>
                <span className="text-[13px] text-muted">
                  questões, {dayCorrect} acertos ({dayQuestions > 0 ? Math.round((dayCorrect / dayQuestions) * 100) : 0}%)
                </span>
              </div>
              <div className="panel overflow-hidden">
                {dayBySubject.map((entry, i) => (
                  <div key={entry.name} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "hairline" : ""}`}>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-semibold truncate">{entry.name}</span>
                      <span className="text-[11px] text-muted">
                        {entry.correct} de {entry.done} questões
                        {entry.count > 1 ? ` (${entry.count} registros)` : ""}
                      </span>
                    </span>
                    <BandTag index={bandIndex(rule.level, entry.accuracy)}>{entry.accuracy}%</BandTag>
                  </div>
                ))}
              </div>
            </>
          )}
        </BottomSheet>
      )}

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

function WeekReviewRow({
  subject,
  rule,
  divider,
  today,
  onPostpone,
}: {
  subject: Subject
  rule: Rule
  divider: boolean
  today: string
  onPostpone: (id: string, newDate: string) => Promise<void>
}) {
  const last = lastLogOf(subject)
  const doneToday = (subject.logs ?? []).some((l) => l.logged_on === today)
  const status = statusOf(subject, today)
  const [postponing, setPostponing] = useState(false)
  const [ppDate, setPpDate] = useState("")

  return (
    <div className={`px-4 py-3.5 transition-opacity duration-300 ${divider ? "hairline" : ""} ${doneToday ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-3">
        {doneToday ? (
          <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-trace">
            <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6 10.5l2.5 2.5 5.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              status === "espera" ? "bg-down" : status === "hoje" ? "bg-trace" : "bg-line"
            }`}
          />
        )}
        <Link
          href={doneToday ? `/assuntos/${subject.id}` : `/registrar?assunto=${subject.id}`}
          className="flex-1 min-w-0"
        >
          <span
            className={`block truncate text-[15px] font-semibold tracking-[-0.015em] ${doneToday ? "line-through" : ""}`}
          >
            {subject.name}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {doneToday
              ? "Feito hoje"
              : `Revisão · ${subject.next_date === today ? "hoje" : `${weekdayShort(subject.next_date)} ${dayMonth(subject.next_date)}`}`}
          </span>
        </Link>
        {last && <BandTag index={bandIndex(rule.level, last.accuracy)}>{last.accuracy}%</BandTag>}
        {!doneToday && (
          <button
            onClick={() => { setPostponing((v) => !v); setPpDate("") }}
            className="text-[11px] font-semibold text-muted active:scale-95"
          >
            Adiar
          </button>
        )}
      </div>
      {postponing && (
        <div className="mt-2 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-muted shrink-0" />
          <input
            type="date"
            value={ppDate}
            min={shiftISO(today, 1)}
            onChange={(e) => setPpDate(e.target.value)}
            className="flex-1 text-[13px] bg-transparent border border-line rounded-lg px-2 py-1.5"
          />
          <button
            onClick={async () => {
              if (!ppDate) return
              await onPostpone(subject.id, ppDate)
              setPostponing(false)
            }}
            disabled={!ppDate}
            className="text-[12px] font-semibold text-white bg-trace rounded-lg px-3 py-1.5 disabled:opacity-40 active:scale-95"
          >
            OK
          </button>
        </div>
      )}
    </div>
  )
}
