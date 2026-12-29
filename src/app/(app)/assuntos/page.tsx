"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight, Search, X } from "lucide-react"
import { BottomSheet } from "@/components/mr1/bottom-sheet"
import { BandTag } from "@/components/mr1/band-tag"
import { stepName } from "@/components/mr1/timeline"
import { getRule } from "@/lib/db/rule"
import { getSubjects, getTrackedLessonIds, lastLogOf, statusOf } from "@/lib/db/subjects"
import { getGradeLessonCount } from "@/lib/db/grade-lessons"
import { bandIndex, DEFAULT_RULE, type Rule } from "@/lib/engine/review-rule"
import type { Source, Subject, SubjectStatus } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { dayMonth } from "@/lib/dates"
import { useToday } from "@/lib/use-today"

type StatusFilter = SubjectStatus | "todos"
type Dimension = "status" | "step" | "source"

const STATUS_LABEL: Record<StatusFilter, string> = {
  todos: "Todas as situações",
  hoje: "Para hoje",
  espera: "Atrasadas",
  agendado: "Agendadas",
}

const SOURCE_LABEL: Record<Source, string> = {
  grade: "Aula da grade",
  livre: "Estudo livre",
}

export default function AssuntosPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const clientToday = useToday()

  const [status, setStatus] = useState<StatusFilter>("todos")
  const [step, setStep] = useState<number | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [sheet, setSheet] = useState<Dimension | null>(null)
  const [gradeTotal, setGradeTotal] = useState(0)
  const [trackedCount, setTrackedCount] = useState(0)
  const [search, setSearch] = useState("")

  useEffect(() => {
    let active = true
    Promise.all([getSubjects(), getRule(), getGradeLessonCount(), getTrackedLessonIds()])
      .then(([list, currentRule, total, tracked]) => {
        if (!active) return
        setSubjects(list)
        setRule(currentRule)
        setGradeTotal(total)
        setTrackedCount(tracked.length)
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
  }, [])

  const today = clientToday ?? ""

  const matches = useCallback(
    (s: Subject, ignore?: Dimension) =>
      (ignore === "status" || status === "todos" || statusOf(s, today) === status) &&
      (ignore === "step" || step === null || s.step === step) &&
      (ignore === "source" || source === null || s.source === source),
    [status, step, source, today],
  )

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return subjects
      .filter((s) => matches(s))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.big_area ?? "").toLowerCase().includes(q))
  }, [subjects, matches, search])

  const steps = useMemo(() => {
    const set = new Set(subjects.map((s) => s.step))
    return [...set].sort((a, b) => a - b)
  }, [subjects])

  const count = useCallback(
    (dimension: Dimension, predicate: (s: Subject) => boolean) =>
      subjects.filter((s) => matches(s, dimension) && predicate(s)).length,
    [subjects, matches],
  )

  const filtered = status !== "todos" || step !== null || source !== null

  if (error) return <LoadError message={error} />
  if (loading || !clientToday)
    return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  const byStatus = (value: SubjectStatus) => subjects.filter((s) => statusOf(s, today) === value).length

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold tracking-[-0.025em]">Assuntos</h1>
        <Link href="/grade" className="text-xs font-semibold text-trace">Ver grade completa</Link>
      </div>

      {/* Grade progress + stats */}
      <section className="panel p-4">
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-[13px] font-semibold">Grade do EMR</span>
          <span className="mono text-xs text-muted">{trackedCount} de {gradeTotal} aulas</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <i className="block h-full rounded-full bg-trace" style={{ width: `${gradeTotal ? Math.max(2, Math.round((trackedCount / gradeTotal) * 100)) : 2}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="mono text-[17px] font-semibold">{subjects.length}</span>
            <span className="text-[10px] text-muted">acompanhando</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="mono text-[17px] font-semibold text-trace">{byStatus("hoje")}</span>
            <span className="text-[10px] text-muted">para hoje</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className={`mono text-[17px] font-semibold ${byStatus("espera") > 0 ? "text-down" : ""}`}>{byStatus("espera")}</span>
            <span className="text-[10px] text-muted">atrasadas</span>
          </div>
        </div>
      </section>

      <label className="panel flex items-center gap-2.5 px-3.5 py-2.5">
        <Search className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar assunto"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
        />
        {search && (
          <button onClick={() => setSearch("")} className="text-muted">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>

      <div className="flex flex-wrap gap-2">
        <Dropdown
          label={status === "todos" ? "Situação" : STATUS_LABEL[status]}
          on={status !== "todos"}
          onClick={() => setSheet("status")}
        />
        <Dropdown
          label={step === null ? "Etapa" : stepName(step)}
          on={step !== null}
          onClick={() => setSheet("step")}
        />
        <Dropdown
          label={source === null ? "Origem" : SOURCE_LABEL[source]}
          on={source !== null}
          onClick={() => setSheet("source")}
        />
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setStatus("todos")
              setStep(null)
              setSource(null)
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-trace"
          >
            <X className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <p className="panel p-4 text-[13px] text-muted">
          Nenhum assunto com esses filtros. Limpe os filtros para ver a lista inteira.
        </p>
      ) : (
        <div className="panel overflow-hidden">
          {list.map((s, i) => {
            const last = lastLogOf(s)
            const state = statusOf(s, today)
            return (
              <Link
                key={s.id}
                href={`/assuntos/${s.id}`}
                className={`flex items-center gap-3 px-4 py-3.5 ${i ? "hairline" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold tracking-[-0.015em]">
                    {s.name}
                  </span>
                  <span className={`mt-0.5 block truncate text-xs ${state === "espera" ? "text-down" : "text-muted"}`}>
                    {[
                      stepName(s.step),
                      state === "espera" ? "atrasada" : state === "hoje" ? "hoje" : `volta ${dayMonth(s.next_date)}`,
                    ].join(", ")}
                  </span>
                </span>
                {last && <BandTag index={bandIndex(rule.level, last.accuracy)}>{last.accuracy}%</BandTag>}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            )
          })}
        </div>
      )}

      {sheet === "status" && (
        <BottomSheet title="Situação" onClose={() => setSheet(null)}>
          <Options
            options={(Object.keys(STATUS_LABEL) as StatusFilter[]).map((key) => ({
              key,
              label: STATUS_LABEL[key],
              count:
                key === "todos"
                  ? count("status", () => true)
                  : count("status", (s) => statusOf(s, today) === key),
              on: status === key,
            }))}
            onPick={(key) => {
              setStatus(key as StatusFilter)
              setSheet(null)
            }}
          />
        </BottomSheet>
      )}

      {sheet === "step" && (
        <BottomSheet title="Etapa" onClose={() => setSheet(null)}>
          <Options
            options={[
              { key: "", label: "Todas as etapas", count: count("step", () => true), on: step === null },
              ...steps.map((value) => ({
                key: String(value),
                label: stepName(value),
                count: count("step", (s) => s.step === value),
                on: step === value,
              })),
            ]}
            onPick={(key) => {
              setStep(key === "" ? null : Number(key))
              setSheet(null)
            }}
          />
        </BottomSheet>
      )}

      {sheet === "source" && (
        <BottomSheet title="Origem" onClose={() => setSheet(null)}>
          <Options
            options={[
              { key: "", label: "Todas as origens", count: count("source", () => true), on: source === null },
              ...(Object.keys(SOURCE_LABEL) as Source[]).map((value) => ({
                key: value,
                label: SOURCE_LABEL[value],
                count: count("source", (s) => s.source === value),
                on: source === value,
              })),
            ]}
            onPick={(key) => {
              setSource(key === "" ? null : (key as Source))
              setSheet(null)
            }}
          />
        </BottomSheet>
      )}
    </div>
  )
}

function StatRow({ label, value, divider }: { label: string; value: number; divider?: boolean }) {
  return (
    <div className={`flex items-center justify-between px-4 py-3.5 ${divider ? "hairline" : ""}`}>
      <span className="text-[13px] text-muted">{label}</span>
      <span className="mono text-sm font-semibold">{value}</span>
    </div>
  )
}

function Dropdown({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
        on ? "border-trace bg-trace-soft text-trace" : "border-line bg-surface"
      }`}
    >
      {label}
      <ChevronDown className="h-3.5 w-3.5" />
    </button>
  )
}

function Options({
  options,
  onPick,
}: {
  options: { key: string; label: string; count: number; on: boolean }[]
  onPick: (key: string) => void
}) {
  return (
    <div className="panel mt-4 overflow-hidden">
      {options.map((option, i) => (
        <button
          key={option.key}
          type="button"
          onClick={() => onPick(option.key)}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left ${i ? "hairline" : ""} ${
            option.on ? "bg-trace-soft" : ""
          }`}
        >
          <span className={`flex-1 text-sm ${option.on ? "font-semibold text-trace" : ""}`}>
            {option.label}
          </span>
          <span className="mono text-xs text-muted">{option.count}</span>
        </button>
      ))}
    </div>
  )
}
