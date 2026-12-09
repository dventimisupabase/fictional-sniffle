// POST /ingest: one usage event per model call, sent by the LLM gateway.
// Auth is a shared key in x-ingest-key (set INGEST_API_KEY as a function secret), not a user JWT.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { validateEvent } from './validate.ts'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Constant-time comparison so response time does not leak the key. */
function sameKey(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' })

  const expected = Deno.env.get('INGEST_API_KEY')
  if (!expected) return json(500, { error: 'INGEST_API_KEY is not configured' })
  if (!sameKey(req.headers.get('x-ingest-key') ?? '', expected)) return json(401, { error: 'unauthorized' })

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'body must be valid JSON' })
  }

  const checked = validateEvent(body)
  if (!checked.ok) return json(400, { errors: checked.errors })
  const e = checked.value

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { error } = await supabase.rpc('ingest_usage_event', {
    p_at: e.at,
    p_request_id: e.request_id,
    p_team: e.team,
    p_user_id: e.user_id,
    p_provider: e.provider,
    p_model: e.model,
    p_input_tokens: e.input_tokens,
    p_output_tokens: e.output_tokens,
  })
  if (error) {
    console.error('ingest failed', error.message)
    return json(500, { error: 'could not store event' })
  }
  return json(202, { accepted: e.request_id })
})
