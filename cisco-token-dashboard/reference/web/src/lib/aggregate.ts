export interface DailySpendRow {
  day: string // YYYY-MM-DD, UTC
  team: string
  provider: string
  model: string
  input_tokens: number
  output_tokens: number
  cost_usd: number
  calls: number
}

const monthKey = (d: Date) => d.toISOString().slice(0, 7)
// Sum in micro-dollars (the column has 6 decimals) so 0.1 + 0.2 is exactly 0.3.
const micro = (n: number) => Math.round(n * 1e6)
const usd = (m: number) => m / 1e6

const inMonth = (rows: DailySpendRow[], now: Date) => rows.filter((r) => r.day.slice(0, 7) === monthKey(now))

function rank<T extends string>(rows: DailySpendRow[], key: (r: DailySpendRow) => T) {
  const sums = new Map<T, number>()
  for (const r of rows) sums.set(key(r), (sums.get(key(r)) ?? 0) + micro(r.cost_usd))
  return [...sums.entries()].map(([k, m]) => [k, usd(m)] as const).sort((a, b) => b[1] - a[1])
}

export function monthToDate(rows: DailySpendRow[], now = new Date()): number {
  return usd(inMonth(rows, now).reduce((s, r) => s + micro(r.cost_usd), 0))
}

export function byTeam(rows: DailySpendRow[], now = new Date()) {
  return rank(inMonth(rows, now), (r) => r.team).map(([team, cost]) => ({ team, cost }))
}

export function topModels(rows: DailySpendRow[], n = 10, now = new Date()) {
  return rank(inMonth(rows, now), (r) => `${r.provider} / ${r.model}`)
    .slice(0, n)
    .map(([label, cost]) => ({ label, cost }))
}

export function byDay(rows: DailySpendRow[], days = 30, now = new Date()) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const sums = new Map<string, number>()
  for (const r of rows) sums.set(r.day, (sums.get(r.day) ?? 0) + micro(r.cost_usd))
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10)
    return { day, cost: usd(sums.get(day) ?? 0) }
  })
}
