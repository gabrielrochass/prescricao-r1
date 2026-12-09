"use client"

import { Check } from "lucide-react"
import { BottomSheet } from "./bottom-sheet"
import { BandTag } from "./band-tag"
import {
  LEVELS,
  STREAK_MAX,
  bandHits,
  bandRange,
  bands,
  keepThreshold,
  type Rule,
  type RuleLevel,
} from "@/lib/engine/review-rule"
import { plural } from "@/lib/dates"

/** A régua aberta: a tabela de faixas, o avanço por acerto repetido e o nível. */
export function RuleSheet({
  rule,
  onLevel,
  onClose,
}: {
  rule: Rule
  onLevel: (level: RuleLevel) => void
  onClose: () => void
}) {
  const table = bands(rule.level)

  return (
    <BottomSheet title="Régua de revisão" onClose={onClose}>
      <p className="text-[13px] leading-[1.55] text-muted">
        Você faz um bloco de {rule.questions} questões e o seu acerto decide quando o assunto
        volta. Repetir a mesma faixa na revisão seguinte espaça mais um pouco, porque a retenção
        ficou provada por mais tempo.
      </p>

      <div className="mt-[22px] mb-2.5 flex items-baseline justify-between">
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

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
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

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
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
              onClick={() => onLevel(key)}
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

      <p className="mt-[18px] text-xs leading-[1.6] text-muted">
        Os extremos seguem o mercado: quem vai mal volta em 1 a 3 dias, como manda a revisão de 24
        horas, e quem domina só volta em 45 dias, que é o teto das mentorias e planilhas.
      </p>
    </BottomSheet>
  )
}
