import { assertEquals } from 'jsr:@std/assert@1'
import { validateEvent } from './validate.ts'

const good = {
  request_id: 'req-1',
  team: 'platform-eng',
  provider: 'openai',
  model: 'gpt-x',
  input_tokens: 120,
  output_tokens: 45,
}

Deno.test('accepts a complete event', () => {
  const r = validateEvent({ ...good, at: '2026-12-01T10:00:00Z', user_id: '8f1c0d3e-0000-4000-8000-000000000001' })
  assertEquals(r.ok, true)
  if (r.ok) {
    assertEquals(r.value.at, '2026-12-01T10:00:00.000Z')
    assertEquals(r.value.user_id, '8f1c0d3e-0000-4000-8000-000000000001')
  }
})

Deno.test('defaults at to now and user_id to null', () => {
  const before = Date.now()
  const r = validateEvent(good)
  assertEquals(r.ok, true)
  if (r.ok) {
    assertEquals(r.value.user_id, null)
    assertEquals(Date.parse(r.value.at) >= before, true)
  }
})

Deno.test('rejects a non-object body', () => {
  assertEquals(validateEvent('nope').ok, false)
  assertEquals(validateEvent(null).ok, false)
  assertEquals(validateEvent([]).ok, false)
})

Deno.test('rejects missing or empty required strings', () => {
  for (const key of ['request_id', 'team', 'provider', 'model']) {
    const missing = { ...good } as Record<string, unknown>
    delete missing[key]
    assertEquals(validateEvent(missing).ok, false, `${key} missing`)
    assertEquals(validateEvent({ ...good, [key]: '  ' }).ok, false, `${key} blank`)
  }
})

Deno.test('rejects negative, fractional or non-numeric token counts', () => {
  for (const bad of [-1, 1.5, '12', null, Number.NaN]) {
    assertEquals(validateEvent({ ...good, input_tokens: bad }).ok, false, `input ${bad}`)
    assertEquals(validateEvent({ ...good, output_tokens: bad }).ok, false, `output ${bad}`)
  }
})

Deno.test('rejects token counts that overflow a Postgres int', () => {
  assertEquals(validateEvent({ ...good, input_tokens: 2_147_483_648 }).ok, false)
})

Deno.test('rejects an unparseable timestamp and a bad user_id', () => {
  assertEquals(validateEvent({ ...good, at: 'yesterday-ish' }).ok, false)
  assertEquals(validateEvent({ ...good, user_id: 'not-a-uuid' }).ok, false)
})

Deno.test('reports every problem at once', () => {
  const r = validateEvent({ ...good, team: '', input_tokens: -5 })
  assertEquals(r.ok, false)
  if (!r.ok) assertEquals(r.errors.length, 2)
})
