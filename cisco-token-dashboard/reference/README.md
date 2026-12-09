# AI token usage dashboard: reference implementation

A working version of the architecture in the walkthrough (`../index.html`). Everything on the "Supabase project" side of the diagram is real here; the gateway, identity provider, provider backfill and Slack alerts are stubbed or left out.

```
supabase/migrations/   schema, RLS, rollups, schedules
supabase/tests/        pgTAP tests (supabase test db)
supabase/functions/    ingest Edge Function (+ Deno tests)
supabase/seed.sql      30 days of sample data, placeholder prices
scripts/               demo users (local or hosted)
web/                   Next.js dashboard (sign in, charts, live totals)
```

## Run it locally

Needs Docker, the Supabase CLI, Deno and Node.

```bash
supabase start                       # ports are 563xx, set in supabase/config.toml
supabase db reset                    # applies migrations, then seed.sql
scripts/apply-demo-users.sh local    # platform@, datasci@, finance@demo.test / demo-password

cd web && cp .env.example .env.local # paste the anon key from `supabase status`
npm install && npm run dev
```

## Tests

```bash
supabase test db                                        # 25 pgTAP tests
cd supabase/functions/ingest && deno test validate_test.ts
cd web && npm test                                      # aggregation logic
```

The ingest integration test needs `supabase functions serve --env-file supabase/functions/.env` running; see the header of `ingest_integration_test.ts`.

## Send an event

```bash
curl -X POST "$SUPABASE_URL/functions/v1/ingest" \
  -H "x-ingest-key: $INGEST_API_KEY" -H 'content-type: application/json' \
  -d '{"request_id":"r-1","team":"platform-eng","provider":"openai","model":"gpt-small","input_tokens":1000,"output_tokens":500}'
```

The cost is computed at ingest from `model_prices` and the price row used is stored. Totals reach the dashboard after the next rollup (hourly schedule, or `select public.refresh_rollups()`).

## Design notes

- **Team comes from `app_metadata.team`** in the JWT. Users cannot edit `app_metadata`; `user_metadata` they can. `app_metadata.app_role = 'finance'` reads every team. With SAML SSO you would map the identity provider's group attribute into this claim, usually with a custom access token hook.
- **Partitions live in the `private` schema.** A partition in `public` would be reachable through the Data API without the parent table's RLS.
- **Materialized views ignore RLS.** The raw rollup is in `private`; the API reads `public.daily_spend`, a view that applies the same team rule.
- **Dedupe is on `(request_id, at)`.** A partitioned table cannot enforce uniqueness without the partition key, so a backfill row carrying a different timestamp for the same request is not caught.
- **Realtime reads `team_totals`, not events.** One small table, rewritten by `refresh_rollups()`.

## Cisco co-brand

Set `NEXT_PUBLIC_THEME=cisco` at build time to get the Cisco version (logo, palette, Inter). Unset, you get the neutral reference UI.

- Colors come from the Cisco Brand Identity System, "Color" (p. 24): Cisco Blue `#0096D6` (Pantone 2925), Pantone 7477 `#005568`, Pantone 428 `#CFD4D8`, Pantone 423 `#9FA1A4`, white and black. The copy we used is a third-party hosted PDF of an older brand book; confirm against Cisco's current guidelines.
- The logo files in `web/public/brand/cisco/` are the unmodified originals from https://brand-assets.security.cisco.com/ (light variant on light backgrounds, dark variant on dark). Do not recolor them.
- Logo rules applied (pp. 20 to 22): clear space on all sides, no trademark symbol on screen, present but not dominant, 60% contrast or better against the background.
- Cisco Sans is not bundled: the portal does not state its license. The theme uses Inter.
- The page says "Prepared for Cisco · Built on Supabase" so it reads as a demo made for them, not as a Cisco product.

## Not included

The nightly provider pull, budget alerts to Slack, SAML SSO configuration, and a gateway. Each depends on Cisco's actual providers and identity setup.
