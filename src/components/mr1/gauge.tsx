import { keepThreshold, spaceThreshold, type RuleLevel } from "@/lib/engine/review-rule"

/** A régua em barra: onde o acerto caiu entre aproximar, manter e espaçar. */
export function Gauge({ accuracy, level }: { accuracy: number; level: RuleLevel }) {
  const keep = keepThreshold(level)
  const space = spaceThreshold(level)
  return (
    <div className="relative">
      <div
        className="h-[7px] rounded-full"
        style={{
          background:
            `linear-gradient(90deg, var(--down-soft) 0%, var(--down-soft) ${keep}%,` +
            ` var(--hold-soft) ${keep}%, var(--hold-soft) ${space}%,` +
            ` var(--space-soft) ${space}%, var(--space-soft) 100%)`,
        }}
      />
      <div
        className="absolute top-[-4px] w-[2px] h-[15px] rounded-sm bg-ink"
        style={{ left: `calc(${Math.min(99, Math.max(1, accuracy))}% - 1px)` }}
      />
      <div className="mt-2 flex justify-between text-[10px] text-muted">
        <span>aproxima</span>
        <span>mantém</span>
        <span>espaça</span>
      </div>
      <div className="relative h-[11px] text-[9.5px] text-muted mono">
        <span className="absolute -translate-x-1/2" style={{ left: `${keep}%` }}>
          {keep}%
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: `${space}%` }}>
          {space}%
        </span>
      </div>
    </div>
  )
}
