const fmt = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function BarList({ items }: { items: { label: string; cost: number }[] }) {
  const max = Math.max(...items.map((i) => i.cost), 0.000001)
  return (
    <ul className="bars">
      {items.map((i) => (
        <li key={i.label}>
          <span className="bar-label">{i.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(i.cost / max) * 100}%` }} /></span>
          <span className="bar-value">{fmt(i.cost)}</span>
        </li>
      ))}
      {items.length === 0 && <li className="empty">No spend this month yet.</li>}
    </ul>
  )
}

export function LineChart({ points }: { points: { day: string; cost: number }[] }) {
  const W = 640, H = 200, P = 28
  const max = Math.max(...points.map((p) => p.cost), 0.000001)
  const x = (i: number) => P + (i * (W - P * 2)) / Math.max(points.length - 1, 1)
  const y = (c: number) => H - P - (c / max) * (H - P * 2)
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.cost).toFixed(1)}`).join(' ')
  const first = points[0]?.day.slice(5), last = points[points.length - 1]?.day.slice(5)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Spend by day" className="line">
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} className="axis" />
      <path d={d} className="line-path" />
      <text x={P} y={H - 8} className="tick">{first}</text>
      <text x={W - P} y={H - 8} className="tick" textAnchor="end">{last}</text>
      <text x={P} y={14} className="tick">{fmt(max)} peak</text>
    </svg>
  )
}
