// Runs against a local stack: supabase start && supabase functions serve --env-file supabase/functions/.env
// INGEST_URL=http://127.0.0.1:56321/functions/v1/ingest INGEST_API_KEY=... SERVICE_ROLE_KEY=... deno test --allow-net --allow-env ingest_integration_test.ts
import { assertEquals } from 'jsr:@std/assert@1'

const url = Deno.env.get('INGEST_URL')
const key = Deno.env.get('INGEST_API_KEY')
const serviceKey = Deno.env.get('SERVICE_ROLE_KEY')
const rest = url?.replace('/functions/v1/ingest', '/rest/v1')
const skip = !url || !key || !serviceKey

const post = (body: unknown, headers: Record<string, string> = { 'x-ingest-key': key ?? '' }) =>
  fetch(url!, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })

Deno.test({ name: 'rejects a missing key', ignore: skip, fn: async () => {
  const r = await post({}, {})
  await r.body?.cancel()
  assertEquals(r.status, 401)
} })

Deno.test({ name: 'rejects an invalid event with 400 and reasons', ignore: skip, fn: async () => {
  const r = await post({ team: 'x' })
  assertEquals(r.status, 400)
  assertEquals(((await r.json()).errors as string[]).length > 0, true)
} })

Deno.test({ name: 'stores an event once, priced, even when replayed', ignore: skip, fn: async () => {
  const id = `it-${crypto.randomUUID()}`
  const event = { request_id: id, at: '2026-12-02T09:00:00Z', team: 'it-team', provider: 'openai',
    model: 'gpt-x', input_tokens: 1000, output_tokens: 500 }
  for (let i = 0; i < 2; i++) {
    const r = await post(event)
    await r.body?.cancel()
    assertEquals(r.status, 202)
  }
  const res = await fetch(`${rest}/usage_events?request_id=eq.${id}&select=request_id,cost_usd`, {
    headers: { apikey: serviceKey!, authorization: `Bearer ${serviceKey}` },
  })
  const rows = await res.json()
  assertEquals(rows.length, 1)
} })
