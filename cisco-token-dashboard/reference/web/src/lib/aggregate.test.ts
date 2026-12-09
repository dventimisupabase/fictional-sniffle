import { describe, expect, it } from 'vitest'
import { byDay, byTeam, monthToDate, topModels, type DailySpendRow } from './aggregate'

const row = (over: Partial<DailySpendRow>): DailySpendRow => ({
  day: '2026-12-01', team: 'platform-eng', provider: 'openai', model: 'gpt-large',
  input_tokens: 100, output_tokens: 50, cost_usd: 1, calls: 1, ...over,
})
const now = new Date('2026-12-09T15:00:00Z')

describe('monthToDate', () => {
  it('sums only the current UTC month', () => {
    const rows = [row({ day: '2026-12-01', cost_usd: 2 }), row({ day: '2026-12-09', cost_usd: 3 }), row({ day: '2026-11-30', cost_usd: 100 })]
    expect(monthToDate(rows, now)).toBe(5)
  })
  it('is 0 for no rows', () => expect(monthToDate([], now)).toBe(0))
  it('avoids float drift when adding cents', () => {
    expect(monthToDate([row({ cost_usd: 0.1 }), row({ cost_usd: 0.2 })], now)).toBe(0.3)
  })
})

describe('byTeam', () => {
  it('groups month to date by team, largest first', () => {
    const rows = [row({ team: 'a', cost_usd: 1 }), row({ team: 'b', cost_usd: 5 }), row({ team: 'a', cost_usd: 2, model: 'x' }), row({ team: 'b', day: '2026-11-01', cost_usd: 99 })]
    expect(byTeam(rows, now)).toEqual([{ team: 'b', cost: 5 }, { team: 'a', cost: 3 }])
  })
})

describe('byDay', () => {
  it('returns one point per day for the window, filling gaps with zero, oldest first', () => {
    const rows = [row({ day: '2026-12-09', cost_usd: 4 }), row({ day: '2026-12-07', cost_usd: 1 }), row({ day: '2026-12-07', cost_usd: 2, model: 'x' })]
    expect(byDay(rows, 4, now)).toEqual([
      { day: '2026-12-06', cost: 0 }, { day: '2026-12-07', cost: 3 }, { day: '2026-12-08', cost: 0 }, { day: '2026-12-09', cost: 4 },
    ])
  })
  it('ignores rows outside the window', () => {
    expect(byDay([row({ day: '2026-10-01', cost_usd: 9 })], 3, now).every((p) => p.cost === 0)).toBe(true)
  })
})

describe('topModels', () => {
  it('ranks provider/model pairs month to date and limits the list', () => {
    const rows = [
      row({ provider: 'openai', model: 'gpt-large', cost_usd: 1 }),
      row({ provider: 'anthropic', model: 'claude-large', cost_usd: 7 }),
      row({ provider: 'openai', model: 'gpt-large', cost_usd: 2, team: 'b' }),
      row({ provider: 'bedrock', model: 'titan-text', cost_usd: 0.5 }),
    ]
    expect(topModels(rows, 2, now)).toEqual([
      { label: 'anthropic / claude-large', cost: 7 },
      { label: 'openai / gpt-large', cost: 3 },
    ])
  })
})
