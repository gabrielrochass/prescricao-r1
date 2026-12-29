"use client"

import { useEffect, useMemo, useState } from "react"
import { getSubjects } from "@/lib/db/subjects"
import { getRule } from "@/lib/db/rule"
import { bandIndex, DEFAULT_RULE, type Rule } from "@/lib/engine/review-rule"
import { BandTag } from "@/components/mr1/band-tag"
import type { Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { shiftISO, todayISO, plural } from "@/lib/dates"
import { useToday } from "@/lib/use-today"

export default function DesempenhoPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const clientToday = useToday()

  useEffect(() => {
    Promise.all([getSubjects(), getRule()])
      .then(([list, r]) => { setSubjects(list); setRule(r); setLoading(false) })
      .catch((e: unknown) => { setError(errorMessage(e)); setLoading(false) })
  }, [])

  const today = clientToday ?? ""

  // All logs flat
  const allLogs = useMemo(() =>
    subjects.flatMap((s) =>
      (s.logs ?? []).map((l) => ({ ...l, subjectName: s.name, bigArea: s.big_area || "Outros" }))
    ),
  [subjects])

  // Global stats
  const totalQuestions = allLogs.reduce((s, l) => s + l.questions_done, 0)
  const totalCorrect = allLogs.reduce((s, l) => s + l.questions_correct, 0)
  const globalAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0
  const daysStudied = new Set(allLogs.map((l) => l.logged_on)).size

  // Heatmap: last 90 days
  const heatmapData = useMemo(() => {
    if (!today) return []
    const dateMap = new Map<string, number>()
    for (const l of allLogs) {
      dateMap.set(l.logged_on, (dateMap.get(l.logged_on) ?? 0) + l.questions_done)
    }
    return Array.from({ length: 91 }, (_, i) => {
      const d = shiftISO(today, -(90 - i))
      return { date: d, count: dateMap.get(d) ?? 0 }
    })
  }, [allLogs, today])

  const maxCount = Math.max(1, ...heatmapData.map((d) => d.count))

  // Area performance
  const areaPerformance = useMemo(() => {
    const map = new Map<string, { done: number; correct: number; subjects: number }>()
    for (const s of subjects) {
      const area = s.big_area || "Outros"
      const existing = map.get(area) ?? { done: 0, correct: 0, subjects: 0 }
      existing.subjects++
      for (const l of s.logs ?? []) {
        existing.done += l.questions_done
        existing.correct += l.questions_correct
      }
      map.set(area, existing)
    }
    return [...map.entries()]
      .map(([area, { done, correct, subjects: count }]) => ({
        area,
        done,
        correct,
        accuracy: done > 0 ? Math.round((correct / done) * 100) : 0,
        subjects: count,
      }))
      .sort((a, b) => b.done - a.done)
  }, [subjects])

  // Weekly accuracy trend (last 12 weeks)
  const weeklyTrend = useMemo(() => {
    if (!today) return []
    const weeks: { label: string; accuracy: number | null; done: number }[] = []
    for (let w = 11; w >= 0; w--) {
      const weekEnd = shiftISO(today, -w * 7)
      const weekStart = shiftISO(weekEnd, -6)
      let done = 0, correct = 0
      for (const l of allLogs) {
        if (l.logged_on >= weekStart && l.logged_on <= weekEnd) {
          done += l.questions_done
          correct += l.questions_correct
        }
      }
      weeks.push({
        label: weekStart.slice(5),
        accuracy: done > 0 ? Math.round((correct / done) * 100) : null,
        done,
      })
    }
    return weeks
  }, [allLogs, today])

  // Weakness ranking
  const weaknesses = useMemo(() => {
    if (!today) return []
    return subjects
      .filter((s) => (s.logs?.length ?? 0) > 0)
      .map((s) => {
        const logs = s.logs ?? []
        const done = logs.reduce((sum, l) => sum + l.questions_done, 0)
        const correct = logs.reduce((sum, l) => sum + l.questions_correct, 0)
        const accuracy = done > 0 ? Math.round((correct / done) * 100) : 0
        const lastLog = logs[logs.length - 1]
        const daysSince = lastLog
          ? Math.max(0, Math.floor((new Date(today + "T12:00").getTime() - new Date(lastLog.logged_on + "T12:00").getTime()) / 86_400_000))
          : 999
        const priority = (100 - accuracy) * Math.sqrt(daysSince + 1)
        return { name: s.name, area: s.big_area, accuracy, daysSince, priority, done }
      })
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 8)
  }, [subjects, today])

  if (error) return <LoadError message={error} />
  if (loading || !clientToday)
    return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Desempenho</h1>
      </header>

      {/* Global stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="panel p-3 text-center">
          <span className="mono text-[20px] font-semibold">{totalQuestions}</span>
          <span className="block text-[10px] text-muted mt-0.5">questões</span>
        </div>
        <div className="panel p-3 text-center">
          <span className={`mono text-[20px] font-semibold ${globalAccuracy >= 70 ? "text-trace" : ""}`}>{globalAccuracy}%</span>
          <span className="block text-[10px] text-muted mt-0.5">acerto geral</span>
        </div>
        <div className="panel p-3 text-center">
          <span className="mono text-[20px] font-semibold">{daysStudied}</span>
          <span className="block text-[10px] text-muted mt-0.5">dias estudados</span>
        </div>
      </div>

      {/* Heatmap */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted mb-3">
          Atividade nos últimos 90 dias
        </p>
        <div className="panel p-3">
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(13, 1fr)" }}>
            {heatmapData.map(({ date, count }) => (
              <div
                key={date}
                title={`${date}: ${count}q`}
                className="aspect-square rounded-[3px]"
                style={{
                  background: count === 0
                    ? "var(--line)"
                    : `color-mix(in oklch, var(--trace) ${Math.max(20, Math.round((count / maxCount) * 100))}%, transparent)`,
                }}
              />
            ))}
          </div>
          <div className="flex items-center justify-end gap-1.5 mt-2">
            <span className="text-[9px] text-muted">menos</span>
            {[0, 25, 50, 75, 100].map((pct) => (
              <div
                key={pct}
                className="h-[10px] w-[10px] rounded-[2px]"
                style={{
                  background: pct === 0
                    ? "var(--line)"
                    : `color-mix(in oklch, var(--trace) ${Math.max(20, pct)}%, transparent)`,
                }}
              />
            ))}
            <span className="text-[9px] text-muted">mais</span>
          </div>
        </div>
      </section>

      {/* Weekly accuracy trend */}
      {weeklyTrend.some((w) => w.accuracy !== null) && (
        <section>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted mb-3">
            Acerto por semana
          </p>
          <div className="panel p-4">
            <div className="flex items-end gap-1 h-[80px]">
              {weeklyTrend.map((w, i) => (
                <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
                  {w.accuracy !== null && (
                    <span className="mono text-[8px] text-muted mb-0.5">{w.accuracy}</span>
                  )}
                  <div
                    className="w-full rounded-sm"
                    style={{
                      height: w.accuracy !== null ? `${Math.max(4, (w.accuracy / 100) * 60)}px` : "2px",
                      background: w.accuracy !== null
                        ? w.accuracy >= 80 ? "var(--trace)" : w.accuracy >= 60 ? "var(--hold)" : "var(--down)"
                        : "var(--line)",
                      opacity: w.accuracy !== null ? 1 : 0.25,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Area performance detailed */}
      {areaPerformance.length > 0 && (
        <section>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted mb-3">
            Por grande área
          </p>
          <div className="panel overflow-hidden">
            {areaPerformance.map(({ area, accuracy, done, subjects: count }, i) => (
              <div key={area} className={`px-4 py-3.5 ${i > 0 ? "hairline" : ""}`}>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-[14px] font-semibold">{area}</span>
                  <span className="mono text-xs text-muted">{accuracy}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line mb-1.5">
                  <i
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(4, accuracy)}%`,
                      background: accuracy >= 80 ? "var(--trace)" : accuracy >= 60 ? "var(--hold)" : "var(--down)",
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted">
                  {plural(count, "assunto", "assuntos")} · {done} questões
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weakness ranking */}
      {weaknesses.length > 0 && (
        <section>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted mb-3">
            Precisam de atenção
          </p>
          <div className="panel overflow-hidden">
            {weaknesses.map((w, i) => (
              <div key={w.name} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "hairline" : ""}`}>
                <span className="mono text-[11px] text-muted w-4 text-right shrink-0">{i + 1}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-semibold truncate">{w.name}</span>
                  <span className="text-[11px] text-muted">
                    {w.area && `${w.area} · `}
                    {w.daysSince > 0 ? `há ${plural(w.daysSince, "dia", "dias")}` : "hoje"} · {w.done}q
                  </span>
                </span>
                <BandTag index={bandIndex(rule.level, w.accuracy)}>{w.accuracy}%</BandTag>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
