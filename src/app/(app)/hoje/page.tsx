"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight, Ruler } from "lucide-react"
import { BandTag } from "@/components/mr1/band-tag"
import { RuleSheet } from "@/components/mr1/rule-sheet"
import { stepName } from "@/components/mr1/timeline"
import { getSubjects, getTrackedLessonIds, lastLogOf, recalcAll, statusOf } from "@/lib/db/subjects"
import { getGradeLessonCount, getNextSuggestions } from "@/lib/db/grade-lessons"
import type { GradeLesson } from "@/lib/types"
import { FALLBACK_NAME, getDisplayName, getRule, setRuleLevel } from "@/lib/db/rule"
import { bandIndex, DEFAULT_RULE, type Rule, type RuleLevel } from "@/lib/engine/review-rule"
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
  const [sheet, setSheet] = useState(false)
  const [suggestions, setSuggestions] = useState<GradeLesson[]>([])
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
        const next = await getNextSuggestions(trackedIds, 3)
        if (active) setSuggestions(next)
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

  async function changeLevel(level: RuleLevel) {
    const next = { ...rule, level }
    setRule(next)
    await setRuleLevel(level)
    await recalcAll(next)
    const [list, currentRule, displayName, total, trackedIds] = await fetchAll()
    setSubjects(list)
    setRule(currentRule)
    setName(displayName)
    setGradeTotal(total)
    setSuggestions(await getNextSuggestions(trackedIds, 3))
    setSheet(false)
  }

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

      <section className="panel p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-semibold">Seu progresso</span>
          <span className="mono text-xs text-muted">
            {tracked} de {gradeTotal} aulas
          </span>
        </div>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-line">
          <i
            className="block h-full rounded-full bg-trace"
            style={{ width: `${gradeTotal ? Math.max(2, Math.round((tracked / gradeTotal) * 100)) : 2}%` }}
          />
        </div>
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          <Stat value={String(registros)} label="registros" />
          <Stat value={`${average}%`} label="acerto médio" />
          <Stat value={`${onTrack}%`} label="em dia" accent={onTrack === 100} />
          <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1">
              <span className={`mono text-[19px] font-semibold tracking-[-0.03em] ${streak > 0 ? "text-trace" : ""}`}>
                {streak}
              </span>
              {streak > 0 && <Flame streak={streak} />}
            </span>
            <span className="text-[11px] text-muted">sequência</span>
          </div>
        </div>

        {/* Mini accuracy spark — last 7 days */}
        {recentAccuracy.some((v) => v !== null) && (
          <div className="mt-3 flex items-end gap-[3px] h-[28px]">
            {recentAccuracy.map((val, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm transition-all"
                style={{
                  height: val !== null ? `${Math.max(12, (val / 100) * 28)}px` : "4px",
                  background: val !== null
                    ? val >= 80 ? "var(--trace)" : val >= 60 ? "var(--hold)" : "var(--down)"
                    : "var(--line)",
                  opacity: val !== null ? 1 : 0.4,
                }}
                title={val !== null ? `${val}%` : "sem registro"}
              />
            ))}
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
              <SubjectRow key={s.id} subject={s} rule={rule} divider={i > 0} />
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
              <SubjectRow key={s.id} subject={s} rule={rule} divider={i > 0} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Próximos sete dias
          </p>
          <span className="text-xs text-muted">{plural(weekCount, "revisão", "revisões")}</span>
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

      {/* Suggestions: next lessons from EMR grade */}
      {suggestions.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              Sugestão de estudo
            </p>
            <Link href="/grade" className="text-xs font-semibold text-trace">
              Ver grade
            </Link>
          </div>
          <div className="panel overflow-hidden">
            {suggestions.map((lesson, i) => (
              <Link
                key={lesson.id}
                href={`/registrar?lesson=${lesson.id}`}
                className={`flex items-center gap-3 px-4 py-3.5 ${i > 0 ? "hairline" : ""}`}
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
          <p className="mt-2 px-1 text-[11px] text-muted">
            Na ordem de prioridade do EMR para ENAMED e SES-PE.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => setSheet(true)}
        className="panel flex items-center justify-center gap-2 p-3.5 text-sm font-semibold"
      >
        <Ruler className="h-4 w-4 text-trace" />
        Régua de revisão
      </button>

      {sheet && <RuleSheet rule={rule} onLevel={changeLevel} onClose={() => setSheet(false)} />}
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
  // Flame grows slightly with longer streaks
  const size = streak >= 14 ? 20 : streak >= 7 ? 18 : 16
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className="animate-flame"
      aria-label={`${streak} dias seguidos`}
    >
      <path
        d="M12 2c0 4-4 6-4 10a4 4 0 0 0 8 0c0-2-1.5-3-2-4-.5 1-2 2-2 2s1-3 0-8z"
        fill="var(--trace)"
        opacity="0.85"
      />
      <path
        d="M12 12c0 1.5-1 2.5-1 4a1.5 1.5 0 0 0 3 0c0-1-.5-1.5-1-2-.2.5-.6 1-1 1z"
        fill="var(--hold)"
        opacity="0.9"
      />
    </svg>
  )
}

function SubjectRow({ subject, rule, divider }: { subject: Subject; rule: Rule; divider: boolean }) {
  const last = lastLogOf(subject)
  const days = daysUntil(subject.next_date)
  return (
    <Link
      href={`/assuntos/${subject.id}`}
      className={`flex items-center gap-3 px-4 py-3.5 ${divider ? "hairline" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold tracking-[-0.015em]">
          {subject.name}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">
          {[
            stepName(subject.step),
            days < 0 ? "em espera" : `volta ${dayMonth(subject.next_date)}`,
            `${rule.questions} questões`,
          ].join(", ")}
        </span>
      </span>
      {last && <BandTag index={bandIndex(rule.level, last.accuracy)}>{last.accuracy}%</BandTag>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  )
}
