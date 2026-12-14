"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, CheckCircle2, CalendarPlus } from "lucide-react"
import { BottomSheet } from "@/components/mr1/bottom-sheet"
import { getGradeLessons } from "@/lib/db/grade-lessons"
import { getTrackedLessonIds } from "@/lib/db/subjects"
import { planStudy, getPlannedStudies, type PlannedStudy } from "@/lib/db/planned-studies"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { todayISO, dayMonth } from "@/lib/dates"
import type { BigArea, Category, GradeLesson } from "@/lib/types"

const CATEGORY_LABEL: Record<Category, string> = {
  essential: "Essencial",
  important: "Importante",
  complementary: "Complementar",
}

const CATEGORY_COLOR: Record<Category, { bg: string; text: string }> = {
  essential: { bg: "bg-down-soft", text: "text-down" },
  important: { bg: "bg-hold-soft", text: "text-hold" },
  complementary: { bg: "bg-space-soft", text: "text-space" },
}

const BIG_AREAS: BigArea[] = [
  "Clínica Médica",
  "Cirurgia",
  "Pediatria",
  "Ginecologia e Obstetrícia",
  "Medicina Preventiva",
]

type Filter = "all" | Category

export default function GradePage() {
  const [lessons, setLessons] = useState<GradeLesson[]>([])
  const [tracked, setTracked] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>("all")
  const [expanded, setExpanded] = useState<BigArea | null>(null)
  const [planned, setPlanned] = useState<PlannedStudy[]>([])
  const [planningLesson, setPlanningLesson] = useState<GradeLesson | null>(null)
  const [planDate, setPlanDate] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([getGradeLessons(), getTrackedLessonIds(), getPlannedStudies()])
      .then(([gl, ids, pl]) => {
        setLessons(gl)
        setTracked(new Set(ids))
        setPlanned(pl)
        setLoading(false)
      })
      .catch((e: unknown) => {
        setError(errorMessage(e))
        setLoading(false)
      })
  }, [])

  const plannedLessonDates = useMemo(() => {
    const map = new Map<string, string>() // lessonId → date
    planned.forEach(p => { if (p.grade_lesson_id) map.set(p.grade_lesson_id, p.planned_date) })
    return map
  }, [planned])

  async function handlePlan() {
    if (!planningLesson || !planDate) return
    setSaving(true)
    try {
      const p = await planStudy({ gradeLessonId: planningLesson.id, name: planningLesson.name, plannedDate: planDate })
      setPlanned(prev => [...prev, p])
      setPlanningLesson(null)
      setPlanDate("")
    } catch (e) { console.error(e) }
    finally { setSaving(false) }
  }

  const filtered = useMemo(
    () => (filter === "all" ? lessons : lessons.filter((l) => l.category === filter)),
    [lessons, filter],
  )

  const byArea = useMemo(() => {
    const map = new Map<BigArea, GradeLesson[]>()
    for (const area of BIG_AREAS) map.set(area, [])
    for (const l of filtered) {
      const list = map.get(l.big_area)
      if (list) list.push(l)
    }
    return map
  }, [filtered])

  const counts = useMemo(() => ({
    total: lessons.length,
    tracked: tracked.size,
    essential: lessons.filter((l) => l.category === "essential").length,
    important: lessons.filter((l) => l.category === "important").length,
    complementary: lessons.filter((l) => l.category === "complementary").length,
  }), [lessons, tracked])

  if (error) return <LoadError message={error} />
  if (loading)
    return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[27px] font-semibold tracking-[-0.03em]">Grade do EMR</h1>
        <p className="mt-0.5 text-[15px]">Extensivo 2025 R1 Bônus</p>
      </header>

      {/* Progress */}
      <section className="panel p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-semibold">Progresso</span>
          <span className="mono text-xs text-muted">
            {counts.tracked} de {counts.total} acompanhadas
          </span>
        </div>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-line">
          <i
            className="block h-full rounded-full bg-trace"
            style={{ width: `${counts.total ? Math.max(2, Math.round((counts.tracked / counts.total) * 100)) : 2}%` }}
          />
        </div>
        <div className="mt-3 flex gap-2 text-[11px]">
          <span className="rounded-full bg-down-soft px-2 py-0.5 text-down font-medium">
            {counts.essential} essenciais
          </span>
          <span className="rounded-full bg-hold-soft px-2 py-0.5 text-hold font-medium">
            {counts.important} importantes
          </span>
          <span className="rounded-full bg-space-soft px-2 py-0.5 text-space font-medium">
            {counts.complementary} compl.
          </span>
        </div>
      </section>

      {/* Filter */}
      <div className="flex gap-1.5">
        {(["all", "essential", "important", "complementary"] as Filter[]).map((f) => {
          const active = filter === f
          const label = f === "all" ? "Todas" : CATEGORY_LABEL[f]
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                active ? "bg-trace text-white" : "bg-surface text-muted border border-line"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Lessons by area */}
      {BIG_AREAS.map((area) => {
        const areaLessons = byArea.get(area) ?? []
        if (areaLessons.length === 0) return null
        const isOpen = expanded === area
        const trackedInArea = areaLessons.filter((l) => tracked.has(l.id)).length

        return (
          <section key={area}>
            <button
              onClick={() => setExpanded(isOpen ? null : area)}
              className="flex w-full items-center justify-between py-2"
            >
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold">{area}</span>
                <span className="mono text-[11px] text-muted">
                  {trackedInArea}/{areaLessons.length}
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            </button>

            {isOpen && (
              <div className="panel overflow-hidden">
                {areaLessons.map((lesson, i) => {
                  const done = tracked.has(lesson.id)
                  const cat = CATEGORY_COLOR[lesson.category]
                  const plannedDate = plannedLessonDates.get(lesson.id)
                  return (
                    <div
                      key={lesson.id}
                      className={`flex items-center gap-3 px-4 py-3 ${
                        i > 0 ? "border-t border-line" : ""
                      } ${done ? "opacity-50" : ""}`}
                    >
                      <span className="mono w-5 text-right text-[11px] text-muted shrink-0">
                        {lesson.sort_order}
                      </span>
                      <Link href={`/registrar?lesson=${lesson.id}`} className="flex-1 min-w-0">
                        <p className={`text-[14px] leading-tight ${done ? "line-through text-muted" : ""}`}>
                          {lesson.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.text}`}>
                            {CATEGORY_LABEL[lesson.category]}
                          </span>
                          {plannedDate && (
                            <span className="text-[10px] text-trace font-medium">
                              {dayMonth(plannedDate)}
                            </span>
                          )}
                        </div>
                      </Link>
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-trace shrink-0" />
                      ) : (
                        <button
                          onClick={(e) => { e.stopPropagation(); setPlanningLesson(lesson); setPlanDate("") }}
                          className="shrink-0 flex items-center gap-1 text-[11px] text-trace font-medium active:scale-95"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          {plannedDate ? "Mover" : "Programar"}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}

      <p className="text-center text-[11px] text-muted pb-4">
        {filtered.length} aulas na ordem de prioridade do EMR para ENAMED e SES-PE.
      </p>

      {planningLesson && (
        <BottomSheet
          title="Programar estudo"
          onClose={() => { setPlanningLesson(null); setPlanDate("") }}
        >
          <div className="panel p-4 mb-4">
            <p className="text-[14px] font-semibold">{planningLesson.name}</p>
            <p className="text-[11px] text-muted mt-0.5">{planningLesson.big_area}</p>
          </div>

          <p className="text-[13px] text-muted mb-3">Para quando você quer programar?</p>

          <label className="panel flex items-center justify-between px-4 py-3 cursor-pointer">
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
            onClick={handlePlan}
            disabled={!planDate || saving}
            className="mt-4 w-full rounded-xl bg-trace py-3 text-[15px] font-semibold text-white disabled:opacity-40 active:scale-[0.98]"
          >
            {saving ? "Salvando..." : "Programar"}
          </button>
        </BottomSheet>
      )}
    </div>
  )
}
