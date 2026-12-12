"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isToday, format, isSameMonth,
} from "date-fns"
import { ptBR } from "date-fns/locale"
import { ChevronLeft, ChevronRight, CalendarClock } from "lucide-react"
import { BandTag } from "@/components/mr1/band-tag"
import { getSubjects, lastLogOf, moveReviewDate, statusOf } from "@/lib/db/subjects"
import { getRule } from "@/lib/db/rule"
import { bandIndex, DEFAULT_RULE, type Rule } from "@/lib/engine/review-rule"
import type { Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { dayMonth, plural } from "@/lib/dates"
import { useToday } from "@/lib/use-today"

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"]

export default function CalendarioPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [viewMonth, setViewMonth] = useState<Date | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [moving, setMoving] = useState<string | null>(null) // subject id being moved
  const [moveTarget, setMoveTarget] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const today = useToday()

  useEffect(() => {
    if (!viewMonth) setViewMonth(new Date())
    Promise.all([getSubjects(), getRule()])
      .then(([list, r]) => { setSubjects(list); setRule(r); setLoading(false) })
      .catch((e: unknown) => { setError(errorMessage(e)); setLoading(false) })
  }, [viewMonth])

  const byDate = useMemo(() => {
    const map = new Map<string, Subject[]>()
    subjects.forEach(s => {
      const list = map.get(s.next_date) ?? []
      list.push(s)
      map.set(s.next_date, list)
    })
    return map
  }, [subjects])

  if (error) return <LoadError message={error} />
  if (loading || !viewMonth || !today)
    return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  const monthStart = startOfMonth(viewMonth)
  const monthEnd = endOfMonth(viewMonth)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const startPad = getDay(monthStart) // 0=Sun
  const monthLabel = format(viewMonth, "MMMM yyyy", { locale: ptBR })

  const selectedList = selectedDate ? (byDate.get(selectedDate) ?? []) : []

  async function handleMove(subjectId: string) {
    if (!moveTarget) return
    await moveReviewDate(subjectId, moveTarget)
    setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, next_date: moveTarget } : s))
    setMoving(null)
    setMoveTarget("")
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="text-[27px] font-semibold tracking-[-0.03em]">Calendário</h1>
        <button onClick={() => { setViewMonth(new Date()); setSelectedDate(today) }} className="text-xs font-semibold text-trace">
          Hoje
        </button>
      </header>

      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => setViewMonth(subMonths(viewMonth, 1))} className="p-2 active:scale-95">
          <ChevronLeft className="h-5 w-5 text-muted" />
        </button>
        <span className="text-[15px] font-semibold capitalize">{monthLabel}</span>
        <button onClick={() => setViewMonth(addMonths(viewMonth, 1))} className="p-2 active:scale-95">
          <ChevronRight className="h-5 w-5 text-muted" />
        </button>
      </div>

      {/* Calendar grid */}
      <div className="panel p-3">
        <div className="grid grid-cols-7 mb-2">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="text-center text-[10px] font-semibold text-muted py-1">{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: startPad }).map((_, i) => <div key={`p${i}`} className="h-12" />)}
          {days.map(d => {
            const iso = format(d, "yyyy-MM-dd")
            const count = byDate.get(iso)?.length ?? 0
            const isNow = isToday(d)
            const isSelected = selectedDate === iso
            const hasOverdue = (byDate.get(iso) ?? []).some(s => statusOf(s, today) === "espera")

            return (
              <button
                key={iso}
                onClick={() => setSelectedDate(iso === selectedDate ? null : iso)}
                className={`h-12 flex flex-col items-center justify-center rounded-xl transition-colors active:scale-95 ${
                  isSelected
                    ? "bg-trace text-white shadow-sm"
                    : isNow
                      ? "bg-trace-soft"
                      : count > 0
                        ? "bg-surface"
                        : ""
                }`}
              >
                <span className={`text-[13px] leading-none ${
                  isSelected ? "font-bold text-white"
                    : isNow ? "font-bold text-trace"
                    : count > 0 ? "font-semibold" : "text-muted"
                }`}>
                  {d.getDate()}
                </span>
                {count > 0 && (
                  <span className={`mono text-[9px] mt-0.5 font-semibold leading-none ${
                    isSelected ? "text-white/80" : hasOverdue ? "text-hold" : "text-trace"
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {/* Legend */}
        <div className="mt-3 pt-2 border-t border-line flex gap-4 justify-center text-[10px] text-muted">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-trace" /> Revisão</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-hold" /> Atrasada</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-trace-soft" /> Hoje</span>
        </div>
      </div>

      {/* Selected day items */}
      {selectedDate && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              {dayMonth(selectedDate)}
            </p>
            <span className="text-xs text-muted">
              {selectedList.length === 0
                ? "Nenhuma revisão"
                : `${selectedList.length} ${plural(selectedList.length, "assunto", "assuntos")}`
              }
            </span>
          </div>

          {selectedList.length === 0 ? (
            <p className="panel p-4 text-[13px] text-muted">Dia livre. Aproveite para adiantar um tema da grade.</p>
          ) : (
            <div className="panel overflow-hidden">
              {selectedList.map((s, i) => {
                const last = lastLogOf(s)
                const isMoving = moving === s.id
                return (
                  <div key={s.id} className={`px-4 py-3 ${i > 0 ? "hairline" : ""}`}>
                    <div className="flex items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{s.name}</span>
                        <span className="text-[11px] text-muted">
                          {s.big_area ?? "livre"} · {rule.questions}q
                        </span>
                      </span>
                      {last && <BandTag index={bandIndex(rule.level, last.accuracy)}>{last.accuracy}%</BandTag>}
                      <button
                        onClick={() => { setMoving(isMoving ? null : s.id); setMoveTarget("") }}
                        className="text-[11px] font-semibold text-trace active:scale-95"
                      >
                        {isMoving ? "Cancelar" : "Mover"}
                      </button>
                    </div>
                    {isMoving && (
                      <div className="mt-2 flex items-center gap-2">
                        <CalendarClock className="h-4 w-4 text-muted shrink-0" />
                        <input
                          type="date"
                          value={moveTarget}
                          min={today}
                          onChange={e => setMoveTarget(e.target.value)}
                          className="flex-1 text-[13px] bg-transparent border border-line rounded-lg px-2 py-1.5"
                        />
                        <button
                          onClick={() => handleMove(s.id)}
                          disabled={!moveTarget}
                          className="text-[12px] font-semibold text-white bg-trace rounded-lg px-3 py-1.5 disabled:opacity-40 active:scale-95"
                        >
                          OK
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
