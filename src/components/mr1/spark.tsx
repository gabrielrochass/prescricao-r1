/** O traço do histórico de acertos, só para dar o sentido da curva. */
export function Spark({ values, width = 72, height = 28 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden />
  const min = Math.min(...values, 40)
  const max = Math.max(...values, 90)
  const span = max - min || 1
  const y = (v: number) => height - 1 - ((v - min) / span) * (height - 2)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * (width - 2) + 1},${y(v)}`).join(" ")
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden>
      <polyline
        points={points}
        stroke="var(--trace)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={width - 1} cy={y(values[values.length - 1])} r="2.5" fill="var(--trace)" />
    </svg>
  )
}
