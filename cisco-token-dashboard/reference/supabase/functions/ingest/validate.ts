export interface UsageEvent {
  at: string
  request_id: string
  team: string
  user_id: string | null
  provider: string
  model: string
  input_tokens: number
  output_tokens: number
}

export type Validation =
  | { ok: true; value: UsageEvent }
  | { ok: false; errors: string[] }

const MAX_INT4 = 2_147_483_647
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Checks one event from the gateway. Reports every problem, not just the first. */
export function validateEvent(body: unknown): Validation {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, errors: ['body must be a JSON object'] }
  }
  const b = body as Record<string, unknown>
  const errors: string[] = []

  const text = (key: string): string => {
    const v = b[key]
    if (typeof v !== 'string' || v.trim() === '') {
      errors.push(`${key} must be a non-empty string`)
      return ''
    }
    return v.trim()
  }
  const count = (key: string): number => {
    const v = b[key]
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > MAX_INT4) {
      errors.push(`${key} must be an integer between 0 and ${MAX_INT4}`)
      return 0
    }
    return v
  }

  const request_id = text('request_id')
  const team = text('team')
  const provider = text('provider')
  const model = text('model')
  const input_tokens = count('input_tokens')
  const output_tokens = count('output_tokens')

  let at = new Date().toISOString()
  if (b.at !== undefined) {
    const ms = typeof b.at === 'string' ? Date.parse(b.at) : Number.NaN
    if (Number.isNaN(ms)) errors.push('at must be an ISO 8601 timestamp')
    else at = new Date(ms).toISOString()
  }

  let user_id: string | null = null
  if (b.user_id !== undefined && b.user_id !== null) {
    if (typeof b.user_id !== 'string' || !UUID.test(b.user_id)) errors.push('user_id must be a UUID')
    else user_id = b.user_id
  }

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, value: { at, request_id, team, user_id, provider, model, input_tokens, output_tokens } }
}
