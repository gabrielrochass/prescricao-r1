"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, Check, Plus, Trash2 } from "lucide-react"
import { BandTag } from "@/components/mr1/band-tag"
import { getRule, getDisplayName, setRuleLevel, setDisplayName, setRuleQuestions, getNotificationSettings, setNotificationsEnabled, getExamDates, setExamDates, FALLBACK_NAME, type ExamDate } from "@/lib/db/rule"
import { subscribePush, unsubscribePush, notifyLocal } from "@/lib/notifications"
import { verseByTheme, formatVerse } from "@/lib/verses"
import { todayISO } from "@/lib/dates"
import { getDailyGoal, setDailyGoal, recalcAll } from "@/lib/db/subjects"
import {
  LEVELS,
  STREAK_MAX,
  bandHits,
  bandRange,
  bands,
  keepThreshold,
  DEFAULT_RULE,
  type Rule,
  type RuleLevel,
} from "@/lib/engine/review-rule"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { plural } from "@/lib/dates"

export default function ReguaPage() {
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [goal, setGoal] = useState(30)
  const [displayName, setName] = useState(FALLBACK_NAME)
  const [notifEnabled, setNotifEnabled] = useState(false)
  const [notifLoading, setNotifLoading] = useState(false)
  const [testingSent, setTestingSent] = useState(false)
  const [exams, setExams] = useState<ExamDate[]>([])
  const [newExamName, setNewExamName] = useState("")
  const [newExamDate, setNewExamDate] = useState("")

  useEffect(() => {
    Promise.all([getRule(), getDailyGoal(), getDisplayName(), getNotificationSettings(), getExamDates()])
      .then(([r, g, n, ns, ed]) => { setRule(r); setGoal(g); setName(n); setNotifEnabled(ns.enabled); setExams(ed); setLoading(false) })
      .catch((e: unknown) => { setError(errorMessage(e)); setLoading(false) })
  }, [])

  async function changeLevel(level: RuleLevel) {
    setSaving(true)
    const next = { ...rule, level }
    setRule(next)
    await setRuleLevel(level)
    await recalcAll(next)
    setSaving(false)
  }

  if (error) return <LoadError message={error} />
  if (loading) return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  const table = bands(rule.level)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Régua de revisão</h1>
        <p className="mt-1 text-[13px] leading-[1.55] text-muted">
          Você faz um bloco de {rule.questions} questões e o seu acerto decide quando o assunto
          volta. Repetir a mesma faixa na revisão seguinte espaça mais um pouco, porque a retenção
          ficou provada por mais tempo.
        </p>
      </header>

      {/* Display name */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Seu nome
        </p>
        <p className="mt-1 mb-3 text-xs text-muted">Como o app te cumprimenta na tela inicial.</p>
        <div className="panel flex items-center px-4 py-3">
          <input
            value={displayName}
            onChange={(e) => setName(e.target.value)}
            onBlur={async () => { if (displayName.trim()) await setDisplayName(displayName.trim()) }}
            className="flex-1 text-[15px] font-semibold bg-transparent outline-none"
            placeholder="Seu nome"
          />
        </div>
      </section>

      {/* Exam dates */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Datas das provas
        </p>
        <p className="mt-1 mb-3 text-xs text-muted">O countdown aparece na tela inicial.</p>
        <div className="panel overflow-hidden">
          {exams.map((exam, i) => (
            <div key={i} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "hairline" : ""}`}>
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-semibold truncate">{exam.name}</span>
                <span className="text-[11px] text-muted">{exam.date}</span>
              </span>
              <button
                onClick={async () => {
                  const next = exams.filter((_, j) => j !== i)
                  setExams(next)
                  await setExamDates(next)
                }}
                className="p-1 text-muted active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className={`flex items-center gap-2 px-4 py-3 ${exams.length > 0 ? "hairline" : ""}`}>
            <input
              value={newExamName}
              onChange={(e) => setNewExamName(e.target.value)}
              placeholder="Nome da prova"
              className="flex-1 text-[13px] bg-transparent outline-none"
            />
            <input
              type="date"
              value={newExamDate}
              onChange={(e) => setNewExamDate(e.target.value)}
              className="text-[13px] bg-transparent border-none"
            />
            <button
              onClick={async () => {
                if (!newExamName.trim() || !newExamDate) return
                const next = [...exams, { name: newExamName.trim(), date: newExamDate }]
                setExams(next)
                await setExamDates(next)
                setNewExamName("")
                setNewExamDate("")
              }}
              disabled={!newExamName.trim() || !newExamDate}
              className="h-7 w-7 rounded-lg bg-trace flex items-center justify-center text-white disabled:opacity-30 active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Band table — same layout as RuleSheet */}
      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Acerto e intervalo
          </p>
          <span className="text-xs text-muted">em {rule.questions} questões</span>
        </div>

        <div className="panel overflow-hidden">
          {table.map(([, days], i) => (
            <div
              key={i}
              className={`flex items-start gap-3.5 px-4 py-3 ${i ? "hairline" : ""}`}
            >
              <span className="flex min-w-0 flex-1 flex-col items-start gap-[5px]">
                <BandTag index={i} className="min-w-[9em]">
                  {bandRange(rule.level, i)}
                </BandTag>
                <span className="max-w-full truncate text-xs text-muted">
                  {bandHits(rule.level, i, rule.questions)} acertos
                </span>
              </span>
              <span className="mono mt-px shrink-0 whitespace-nowrap text-right text-sm font-semibold">
                {plural(days, "dia", "dias")}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Streak mechanic — same as RuleSheet */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Acerto repetido
        </p>
        <p className="mt-1 mb-2.5 text-xs text-muted">Sobe um degrau na tabela a cada revisão mantida.</p>
        <div className="panel p-4">
          <p className="text-[13px] leading-[1.6]">
            Reter um assunto por {table[1][1]} dias prova mais do que retê-lo por {table[table.length - 1][1]}.
            Então {table[1][0]}% hoje marca {table[1][1]} dias; {table[1][0]}% de novo na volta marca{" "}
            {table[0][1]} dias.
          </p>
          <p className="mt-2.5 text-xs leading-[1.6] text-muted">
            O avanço para em {STREAK_MAX} degraus e só conta a partir de {keepThreshold(rule.level)}% de
            acerto. Cair de faixa zera a contagem, e o assunto volta ao intervalo da faixa nova.
          </p>
        </div>
      </section>

      {/* Level selector — same as RuleSheet */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Nível de exigência
        </p>
        <p className="mt-1 mb-2.5 text-xs text-muted">Move a tabela inteira de uma vez.</p>
        <div className="panel overflow-hidden">
          {(Object.keys(LEVELS) as RuleLevel[]).map((key, i) => {
            const on = rule.level === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => changeLevel(key)}
                disabled={saving}
                className={`flex w-full items-center gap-3 px-4 py-3.5 text-left ${i ? "hairline" : ""}`}
              >
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                    on ? "border-trace bg-trace text-white" : "border-line"
                  }`}
                >
                  {on && <Check className="h-3 w-3" />}
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">
                    {LEVELS[key].nome}
                    {key === "padrao" && (
                      <span className="ml-1.5 text-[11px] font-normal text-muted">recomendado</span>
                    )}
                  </span>
                  <span className="text-xs text-muted">{LEVELS[key].desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Questions per session */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Questões por revisão
        </p>
        <p className="mt-1 mb-3 text-xs text-muted">Quantas questões fazer em cada bloco de revisão.</p>
        <div className="panel flex items-center justify-between px-4 py-3">
          <span className="text-[13px]">Questões</span>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => { const n = Math.max(5, rule.questions - 5); setRule(r => ({ ...r, questions: n })); await setRuleQuestions(n) }}
              className="h-8 w-8 rounded-lg border border-line flex items-center justify-center active:scale-95"
            >−</button>
            <span className="mono text-[15px] font-semibold w-8 text-center">{rule.questions}</span>
            <button
              onClick={async () => { const n = Math.min(50, rule.questions + 5); setRule(r => ({ ...r, questions: n })); await setRuleQuestions(n) }}
              className="h-8 w-8 rounded-lg border border-line flex items-center justify-center active:scale-95"
            >+</button>
          </div>
        </div>
      </section>

      {/* Daily goal */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Meta diária de questões
        </p>
        <p className="mt-1 mb-2.5 text-xs text-muted">Quantas questões por dia você quer manter.</p>
        <div className="panel flex items-center justify-between px-4 py-3">
          <span className="text-[13px]">Meta</span>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => { const n = Math.max(5, goal - 5); setGoal(n); await setDailyGoal(n) }}
              className="h-8 w-8 rounded-lg border border-line flex items-center justify-center active:scale-95"
            >−</button>
            <span className="mono text-[15px] font-semibold w-8 text-center">{goal}</span>
            <button
              onClick={async () => { const n = Math.min(200, goal + 5); setGoal(n); await setDailyGoal(n) }}
              className="h-8 w-8 rounded-lg border border-line flex items-center justify-center active:scale-95"
            >+</button>
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
          Notificações
        </p>
        <p className="mt-1 mb-3 text-xs text-muted">
          Lembretes de revisão, motivação e versículos da Bíblia.
        </p>
        <div className="panel overflow-hidden">
          <button
            onClick={async () => {
              setNotifLoading(true)
              try {
                if (notifEnabled) {
                  await unsubscribePush()
                  await setNotificationsEnabled(false)
                  setNotifEnabled(false)
                } else {
                  const ok = await subscribePush()
                  if (ok) {
                    await setNotificationsEnabled(true)
                    setNotifEnabled(true)
                  }
                }
              } finally {
                setNotifLoading(false)
              }
            }}
            disabled={notifLoading}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
          >
            {notifEnabled ? (
              <Bell className="h-4 w-4 text-trace shrink-0" />
            ) : (
              <BellOff className="h-4 w-4 text-muted shrink-0" />
            )}
            <span className="flex-1">
              <span className="block text-sm font-semibold">
                {notifEnabled ? "Ativas" : "Desativadas"}
              </span>
              <span className="text-xs text-muted">
                {notifLoading ? "Configurando…" : notifEnabled ? "Revisões, streak, motivação" : "Toque para ativar"}
              </span>
            </span>
            <span className={`h-2 w-2 rounded-full ${notifEnabled ? "bg-trace" : "bg-line"}`} />
          </button>
          {notifEnabled && (
            <button
              onClick={() => {
                setTestingSent(true)
                const v = verseByTheme('fe', todayISO())
                notifyLocal('MR1 — Teste', formatVerse(v))
                setTimeout(() => setTestingSent(false), 3000)
              }}
              className="flex w-full items-center gap-3 px-4 py-3 hairline text-left"
            >
              <span className="flex-1 text-sm text-trace font-semibold">
                {testingSent ? "Enviado!" : "Testar notificação"}
              </span>
            </button>
          )}
        </div>
      </section>

      <p className="text-xs leading-[1.6] text-muted pb-4">
        Os extremos seguem o mercado: quem vai mal volta em 1 a 3 dias, como manda a revisão de 24
        horas, e quem domina só volta em 45 dias, que é o teto das mentorias e planilhas.
      </p>
    </div>
  )
}
