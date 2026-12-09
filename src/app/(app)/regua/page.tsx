"use client"

import { useEffect, useState } from "react"
import { BandTag } from "@/components/mr1/band-tag"
import { getRule, setRuleLevel } from "@/lib/db/rule"
import { recalcAll } from "@/lib/db/subjects"
import {
  LEVELS,
  STREAK_MAX,
  bandHits,
  bandRange,
  bands,
  keepThreshold,
  spaceThreshold,
  DEFAULT_RULE,
  type Rule,
  type RuleLevel,
} from "@/lib/engine/review-rule"
import { LoadError, errorMessage } from "@/components/mr1/load-error"

const LEVEL_KEYS: RuleLevel[] = ["tranquilo", "padrao", "exigente"]

export default function ReguaPage() {
  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getRule()
      .then((r) => { setRule(r); setLoading(false) })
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
        <h1 className="text-[27px] font-semibold tracking-[-0.03em]">Régua de revisão</h1>
        <p className="mt-0.5 text-[15px]">O acerto decide quando a revisão volta.</p>
      </header>

      {/* Level selector */}
      <section className="panel p-4">
        <p className="text-[13px] font-semibold mb-3">Nível da régua</p>
        <div className="flex gap-2">
          {LEVEL_KEYS.map((lvl) => {
            const info = LEVELS[lvl]
            const active = rule.level === lvl
            return (
              <button
                key={lvl}
                onClick={() => changeLevel(lvl)}
                disabled={saving}
                className={`flex-1 rounded-xl py-2.5 text-[13px] font-medium transition-all active:scale-95 ${
                  active ? "bg-trace text-white" : "border border-line text-muted"
                }`}
              >
                {info.nome}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted">{LEVELS[rule.level].desc}</p>
      </section>

      {/* Band table */}
      <section className="panel overflow-hidden">
        <div className="px-4 py-3 border-b border-line">
          <p className="text-[13px] font-semibold">Faixas de acerto</p>
          <p className="text-[11px] text-muted mt-0.5">
            Acima de {spaceThreshold(rule.level)}% espaça, entre {keepThreshold(rule.level)}% e {spaceThreshold(rule.level) - 1}% mantém, abaixo aproxima.
          </p>
        </div>
        {table.map(([label, days], i) => {
          const range = bandRange(rule.level, i)
          const hits = bandHits(rule.level, i, rule.questions)
          return (
            <div key={i} className={`flex items-center justify-between px-4 py-3 ${i > 0 ? "border-t border-line" : ""}`}>
              <div className="flex items-center gap-2.5">
                <BandTag index={i}>{label}</BandTag>
                <div>
                  <span className="text-[12px] text-muted">{range}</span>
                  <span className="block text-[10px] text-muted">{hits}</span>
                </div>
              </div>
              <span className="mono text-[13px] font-semibold">
                {days === 1 ? "amanhã" : `${days}d`}
              </span>
            </div>
          )
        })}
      </section>

      {/* Streak mechanic */}
      <section className="panel p-4">
        <p className="text-[13px] font-semibold">Avanço por constância</p>
        <p className="text-[11px] text-muted mt-1 leading-[1.6]">
          Cada vez que o acerto fica na mesma faixa ou sobe, conta como uma rodada seguida.
          O intervalo sobe um nível na tabela depois de acertos consecutivos.
          O máximo são {STREAK_MAX} subidas.
        </p>
      </section>

      {/* How it works */}
      <section className="panel p-4">
        <p className="text-[13px] font-semibold">Como funciona</p>
        <div className="mt-2 space-y-2 text-[12px] text-muted leading-[1.6]">
          <p>1. Você estuda um assunto e registra feitas e acertos.</p>
          <p>2. O percentual de acerto cai em uma faixa da tabela.</p>
          <p>3. A faixa define quantos dias até a próxima revisão.</p>
          <p>4. Na revisão, o acerto decide de novo. Se melhorar, espaça; se piorar, aproxima.</p>
          <p>5. Você pode ajustar a data manualmente se precisar.</p>
        </div>
      </section>
    </div>
  )
}
