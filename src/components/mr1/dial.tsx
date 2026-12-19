"use client"

import { Minus, Plus } from "lucide-react"

/** Entrada de número por toque: menos, valor medido, mais. */
export function Dial({
  label,
  value,
  hint,
  onChange,
}: {
  label: string
  value: number
  hint?: string
  onChange: (delta: number) => void
}) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1.5">
      <span className="text-xs text-muted">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Diminuir ${label.toLowerCase()}`}
          onClick={() => onChange(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-muted"
        >
          <Minus className="h-[15px] w-[15px]" />
        </button>
        <span className="mono min-w-[2.2ch] text-center text-[30px] font-semibold tracking-[-0.03em]">
          {value}
        </span>
        <button
          type="button"
          aria-label={`Aumentar ${label.toLowerCase()}`}
          onClick={() => onChange(1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-muted"
        >
          <Plus className="h-[15px] w-[15px]" />
        </button>
      </div>
      <span className="h-[13px] text-[11px] text-muted">{hint ?? ""}</span>
    </div>
  )
}
