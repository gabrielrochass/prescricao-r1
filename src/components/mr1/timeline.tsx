import { project, type RuleLevel } from "@/lib/engine/review-rule"
import { dayMonth, plural, shiftISO, todayISO } from "@/lib/dates"

const ORDINAL = ["1ª", "2ª", "3ª", "4ª", "5ª", "6ª", "7ª", "8ª", "9ª", "10ª"]
export const stepName = (step: number) => `${ORDINAL[Math.min(step, ORDINAL.length - 1)]} revisão`

/**
 * As próximas revisões como pontos. Só o primeiro é data marcada;
 * os outros são previsão e aparecem com o ponto tracejado.
 */
export function Timeline({
  level,
  index,
  climbs,
  fromStep,
}: {
  level: RuleLevel
  index: number
  climbs: number
  fromStep: number
}) {
  const today = todayISO()
  const points = project(level, index, climbs)

  return (
    <div className="relative pt-1 pb-0.5">
      <div className="absolute left-[16%] right-[16%] top-[11px] h-px bg-line" />
      <div className="relative flex justify-between">
        {points.map((point, i) => {
          const date = shiftISO(today, point.cumulativeDays)
          return (
            <div
              key={point.cumulativeDays}
              className="animate-rise flex flex-1 flex-col items-center gap-[3px]"
              style={{ animationDelay: `${60 + i * 60}ms` }}
            >
              <span
                className="tl-dot mt-[7px]"
                data-next={i === 0 || undefined}
                data-forecast={i > 0 || undefined}
              />
              <b
                className={`mono text-[13px] font-semibold ${i === 0 ? "text-trace" : "text-muted"}`}
              >
                {dayMonth(date)}
              </b>
              <i className="text-[10.5px] not-italic tracking-[-0.01em]">
                {stepName(fromStep + i)}
              </i>
              <em
                className={`text-[9.5px] not-italic ${i === 0 ? "font-semibold text-trace" : "text-muted"}`}
              >
                {i === 0 ? `volta em ${plural(point.intervalDays, "dia", "dias")}` : "previsão"}
              </em>
            </div>
          )
        })}
      </div>
    </div>
  )
}
