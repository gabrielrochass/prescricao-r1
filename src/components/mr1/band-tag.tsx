import { bandTone } from "@/lib/engine/review-rule"

const TONE = {
  space: "bg-space-soft text-space",
  hold: "bg-hold-soft text-hold",
  down: "bg-down-soft text-down",
} as const

/** A faixa de acerto como etiqueta, na cor que ela tem na régua. */
export function BandTag({
  index,
  children,
  className = "",
}: {
  index: number
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={`mono inline-flex items-center justify-center rounded-md px-[7px] py-[3px] text-xs font-semibold whitespace-nowrap ${TONE[bandTone(index)]} ${className}`}
    >
      {children}
    </span>
  )
}
