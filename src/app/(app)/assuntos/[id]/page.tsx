"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, MoreHorizontal, Pencil, Trash2, CalendarClock } from "lucide-react"
import { BandTag } from "@/components/mr1/band-tag"
import { Gauge } from "@/components/mr1/gauge"
import { Spark } from "@/components/mr1/spark"
import { getRule } from "@/lib/db/rule"
import { clearShift, deleteLog, deleteSubject, getSubject, lastLogOf, updateLog, updateSubject } from "@/lib/db/subjects"
import {
  bandIndex,
  bandRange,
  bands,
  DEFAULT_RULE,
  outcomeOf,
  spaceThreshold,
  keepThreshold,
  type Rule,
} from "@/lib/engine/review-rule"
import type { Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { dayMonth, daysUntil, plural, sinceLabel, whenLabel } from "@/lib/dates"

const shiftLabel = (shift: number) =>
  shift < 0
    ? `volta ${plural(Math.abs(shift), "nível", "níveis")} mais tarde que a régua`
    : `volta ${plural(shift, "nível", "níveis")} mais cedo que a régua`

const CARREGANDO = <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

/** useParams só resolve no cliente, então a rota espera dentro de um Suspense. */
export default function AssuntoPage() {
  return <Suspense fallback={CARREGANDO}>{<Assunto />}</Suspense>
}

function Assunto() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [subject, setSubject] = useState<Subject | null>(null)
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingLog, setEditingLog] = useState<string | null>(null)
  const [editDate, setEditDate] = useState("")
  const [editDone, setEditDone] = useState(0)
  const [editCorrect, setEditCorrect] = useState(0)
  const [editingSubject, setEditingSubject] = useState(false)
  const [editName, setEditName] = useState("")
  const [editArea, setEditArea] = useState("")

  useEffect(() => {
    let active = true
    Promise.all([getSubject(id), getRule()])
      .then(([found, currentRule]) => {
        if (!active) return
        setSubject(found)
        setRule(currentRule)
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
  }, [id])

  if (error) return <LoadError message={error} />
  if (loading) return CARREGANDO

  if (!subject) {
    return (
      <div className="flex flex-col gap-4 pt-4">
        <p className="text-[13px] text-muted">Este assunto não está mais em acompanhamento.</p>
        <Link href="/assuntos" className="text-[13px] font-semibold text-trace">
          Voltar para Assuntos
        </Link>
      </div>
    )
  }

  const logs = subject.logs ?? []
  const last = lastLogOf(subject)
  const until = daysUntil(subject.next_date)
  const since = last ? -daysUntil(last.logged_on) : 0
  const level = rule.level
  const applied = last ? bands(level)[bandIndex(level, last.accuracy) - subject.streak + subject.shift_levels]?.[1] : null

  async function undoShift() {
    if (!subject) return
    const updated = await clearShift(subject, rule)
    setSubject(updated)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Link href="/assuntos" aria-label="Voltar" className="-ml-1.5 pt-1 text-muted">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          {editingSubject ? (
            <div className="flex flex-col gap-2">
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="text-xl font-semibold tracking-[-0.025em] bg-transparent border-b border-line outline-none pb-1"
                autoFocus
              />
              <input
                value={editArea}
                onChange={(e) => setEditArea(e.target.value)}
                placeholder="Área (ex: Cirurgia)"
                className="text-xs text-muted bg-transparent border-b border-line outline-none pb-1"
              />
              <div className="flex gap-2 mt-1">
                <button
                  onClick={async () => {
                    if (!editName.trim()) return
                    const updated = await updateSubject(subject.id, editName.trim(), editArea.trim() || null)
                    setSubject(updated)
                    setEditingSubject(false)
                  }}
                  className="text-[11px] font-semibold text-trace"
                >
                  Salvar
                </button>
                <button onClick={() => setEditingSubject(false)} className="text-[11px] text-muted">
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="truncate text-xl font-semibold tracking-[-0.025em]">{subject.name}</h1>
              <p className="text-xs text-muted">
                {[subject.big_area, subject.source === "grade" ? "aula da grade" : "estudo livre"]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </>
          )}
        </div>
        {!editingSubject && (
          <button
            onClick={() => { setEditName(subject.name); setEditArea(subject.big_area ?? ""); setEditingSubject(true) }}
            className="pt-1 text-muted"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>

      <section className="panel p-4">
        <div className="flex items-end justify-between">
          <div>
            <span className="mb-[3px] block text-xs text-muted">Último acerto</span>
            <span className="mono text-[38px] font-semibold leading-none tracking-[-0.04em]">
              {last ? last.accuracy : "—"}
              <span className="text-xl">%</span>
            </span>
          </div>
          <Spark values={logs.map((l) => l.accuracy)} />
        </div>
        <div className="mt-4">
          <Gauge accuracy={last ? last.accuracy : 0} level={level} />
        </div>
      </section>

      <section className="panel grid grid-cols-[1fr_auto] overflow-hidden">
        <Cell>Próxima revisão</Cell>
        <Value>
          {dayMonth(subject.next_date)}, {whenLabel(until)}
        </Value>

        <Cell divider>Última revisão</Cell>
        <Value divider>{last ? `${dayMonth(last.logged_on)}, ${sinceLabel(since)}` : "—"}</Value>

        <Cell divider>Revisões feitas</Cell>
        <Value divider>{logs.length}</Value>

        <Cell divider>Faixa do último acerto</Cell>
        <Value divider>
          {last ? (
            <BandTag index={bandIndex(level, last.accuracy)}>
              {bandRange(level, bandIndex(level, last.accuracy))}
            </BandTag>
          ) : (
            "—"
          )}
        </Value>

        {subject.streak > 0 && (
          <p className="hairline col-span-2 px-4 py-3.5 text-xs leading-[1.5] text-trace">
            Você manteve esse nível de acerto {subject.streak + 1} vezes seguidas, então a revisão
            ficou mais espaçada
            {applied ? `: ${plural(applied, "dia", "dias")}` : ""}.
          </p>
        )}

        {subject.shift_levels !== 0 && (
          <div className="hairline col-span-2 flex items-center justify-between px-4 py-3.5">
            <span className="text-xs text-trace">
              Ajustado por você, {shiftLabel(subject.shift_levels)}
            </span>
            <button type="button" onClick={undoShift} className="text-xs font-semibold text-trace">
              Desfazer
            </button>
          </div>
        )}
      </section>

      <Link
        href={`/registrar?assunto=${subject.id}`}
        className="rounded-xl bg-trace py-3.5 text-center text-[15px] font-semibold text-white"
      >
        Registrar revisão
      </Link>

      {logs.length > 0 && (
        <section>
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Registros anteriores
          </p>
          <div className="panel overflow-hidden">
            {[...logs].reverse().map((log, i) => {
              const outcome = outcomeOf(level, log.interval_days, null, log.accuracy)
              const isEditing = editingLog === log.id
              return (
                <div key={log.id} className={`px-4 py-3.5 ${i ? "hairline" : ""}`}>
                  <div className="flex items-center gap-3">
                    <span className="flex-1">
                      <span className="mono block text-sm font-semibold">{log.accuracy}%</span>
                      <span className="text-xs text-muted">
                        {log.questions_correct} de {log.questions_done}, {dayMonth(log.logged_on)}
                      </span>
                    </span>
                    <BandTag index={bandIndex(level, log.accuracy)}>
                      {outcome === "up" ? "espaçou" : outcome === "keep" ? "manteve" : "aproximou"}
                    </BandTag>
                    <button
                      onClick={() => {
                        if (isEditing) { setEditingLog(null); return }
                        setEditingLog(log.id)
                        setEditDate(log.logged_on)
                        setEditDone(log.questions_done)
                        setEditCorrect(log.questions_correct)
                      }}
                      className="p-1 text-muted active:scale-95"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </div>
                  {isEditing && (
                    <div className="mt-2 flex flex-col gap-2">
                      <div className="flex gap-2">
                        <label className="flex-1 flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 cursor-pointer">
                          <CalendarClock className="h-3.5 w-3.5 text-muted shrink-0" />
                          <input
                            type="date"
                            value={editDate}
                            onChange={e => setEditDate(e.target.value)}
                            className="text-[12px] bg-transparent border-none flex-1"
                          />
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <label className="flex-1 flex items-center gap-2 rounded-lg border border-line px-2 py-1.5">
                          <span className="text-[11px] text-muted shrink-0">Feitas</span>
                          <input
                            type="number"
                            value={editDone}
                            min={1}
                            onChange={e => { const v = Number(e.target.value); setEditDone(v); setEditCorrect(c => Math.min(c, v)) }}
                            className="mono text-[12px] bg-transparent border-none flex-1 text-right w-12"
                          />
                        </label>
                        <label className="flex-1 flex items-center gap-2 rounded-lg border border-line px-2 py-1.5">
                          <span className="text-[11px] text-muted shrink-0">Acertos</span>
                          <input
                            type="number"
                            value={editCorrect}
                            min={0}
                            max={editDone}
                            onChange={e => setEditCorrect(Math.min(Number(e.target.value), editDone))}
                            className="mono text-[12px] bg-transparent border-none flex-1 text-right w-12"
                          />
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            if (!subject || !editDate || editDone < 1) return
                            const updated = await updateLog(log.id, {
                              logged_on: editDate,
                              questions_done: editDone,
                              questions_correct: Math.min(editCorrect, editDone),
                            }, subject.id, rule)
                            if (updated) setSubject(updated)
                            setEditingLog(null)
                          }}
                          className="text-[11px] font-semibold text-trace active:scale-95 px-2 py-1.5"
                        >
                          Salvar
                        </button>
                        <div className="flex-1" />
                        <button
                          onClick={async () => {
                            if (!subject) return
                            if (!confirm("Excluir este registro?")) return
                            const updated = await deleteLog(log.id, subject.id, rule)
                            if (updated) setSubject(updated)
                            else router.push("/assuntos")
                            setEditingLog(null)
                          }}
                          className="p-1.5 text-down active:scale-95"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <p className="mt-2.5 px-1 text-[11px] leading-[1.5] text-muted">
            Acima de {spaceThreshold(level)}% a revisão espaça; entre {keepThreshold(level)}% e{" "}
            {spaceThreshold(level) - 1}% ela se mantém; abaixo disso ela se aproxima.
          </p>
        </section>
      )}

      {/* Delete */}
      <section className="pt-2">
        <button
          type="button"
          onClick={async () => {
            if (!subject) return
            if (!confirm("Excluir este assunto e todos os registros? Não dá para desfazer.")) return
            try {
              await deleteSubject(subject.id)
              router.push("/assuntos")
            } catch (e) {
              console.error(e)
              alert("Erro ao excluir")
            }
          }}
          className="w-full rounded-card border border-line py-3 text-center text-[13px] font-medium text-down active:scale-[0.98]"
        >
          Excluir assunto
        </button>
      </section>
    </div>
  )
}

function Cell({ children, divider }: { children: React.ReactNode; divider?: boolean }) {
  return (
    <span
      className={`flex items-center pr-2.5 pl-4 py-3.5 text-[13px] tracking-[-0.01em] text-muted ${divider ? "hairline" : ""}`}
    >
      {children}
    </span>
  )
}

function Value({ children, divider }: { children: React.ReactNode; divider?: boolean }) {
  return (
    <span
      className={`mono flex items-center justify-end whitespace-nowrap pr-4 pl-2.5 py-3.5 text-[13px] font-semibold ${divider ? "hairline" : ""}`}
    >
      {children}
    </span>
  )
}
