# AI token usage dashboard: video script

Audience: Pawan and his team at Cisco. Target length: about 3.5 minutes.
Source page: `index.html` in this folder (published as an artifact). Each screen below is one click of **Next**; the URL hash `#s0` to `#s10` jumps straight to it.
Speaker: two voices are fine (David opens and closes, Grant takes the build steps), or one voice throughout. Marked `[D]` and `[G]` as a suggestion.

Facts we do not have yet are marked **(confirm)**. Do not record until each is confirmed or the line is cut.

| #  | Hash   | Screen                          | Time | Voice |
|----|--------|---------------------------------|------|-------|
| 0  | `#s0`  | The full system                 | 0:22 | D     |
| 1  | `#s1`  | Users                           | 0:12 | D     |
| 2  | `#s2`  | Clients and identity            | 0:17 | D     |
| 3  | `#s3`  | Step 1: Capture usage events    | 0:22 | G     |
| 4  | `#s4`  | Step 2: Backfill from providers | 0:20 | G     |
| 5  | `#s5`  | Step 3: Roll up the spend       | 0:20 | G     |
| 6  | `#s6`  | Step 4: Scope access by team    | 0:24 | G     |
| 7  | `#s7`  | Step 5: Dashboard and alerts    | 0:24 | G     |
| 8  | `#s8`  | Connected systems               | 0:14 | D     |
| 9  | `#s9`  | Where Supabase sits             | 0:20 | D     |
| 10 | `#s10` | Start                           | 0:17 | D     |

Total: about 3:30 (retimed to match GRANT_SCRIPT.md).

---

## 0. The full system (0:25) [D]

> Pawan, you told us you wanted an AI dashboard for token usage. This is what that looks like as a system. Read it left to right: the people making model calls, the clients and identity in front of them, a single Supabase project in the middle, and the systems it connects to on the right. Everything inside the green boundary is Supabase. Everything outside stays as it is today.

On screen: full map, personalization strip hidden. Quote from the form visible in the panel.

## 1. Users (0:15) [D]

> Two groups of people. Engineers and applications generate the usage by calling models. Team leads and finance read the result. Nothing about how engineers work has to change.

On screen: camera moves to the Users column.

## 2. Clients and identity (0:25) [D]

> We are assuming your calls already pass through a gateway, and that sign-in is SAML through your existing identity provider **(confirm both)**. The gateway adds one small POST per model call. The dashboard is a web app on whatever hosting you use today.

On screen: camera moves to the Clients and identity column.

## 3. Step 1: Capture usage events (0:30) [G]

> Step one. The gateway sends an event for every model call: which team, which model, how many input and output tokens. One Edge Function validates it and inserts it into a Postgres table. We partition that table by day, so it stays fast as volume grows. You would ask Cursor or Claude Code for exactly this, and that is the prompt you see here.

On screen: Postgres and Edge Functions highlighted; SQL for `usage_events` visible.

## 4. Step 2: Backfill from providers (0:25) [G]

> Not every call goes through the gateway. So each night a scheduled job pulls the providers' own usage exports and fills in anything missing. That is what makes the dashboard total match the invoice, which is the number finance actually cares about.

On screen: Cron, Edge Functions, Model providers highlighted; `cron.schedule` SQL visible.

## 5. Step 3: Roll up the spend (0:25) [G]

> Step three. Charts do not read raw events. A materialized view groups spend by day, team, provider and model, and refreshes on a schedule. Dashboard queries become small index scans instead of scans over millions of rows.

On screen: Postgres, Rollup views, Cron highlighted; materialized view SQL visible.

## 6. Step 4: Scope access by team (0:30) [G]

> Step four is access. People sign in through your identity provider, and the team they belong to travels in their token. One Row Level Security policy compares that team with the team on every row. Finance gets a role that sees everything. The dashboard itself contains no permission logic, so there is nothing to get wrong in the front end.

On screen: Identity provider, Auth, Postgres highlighted; RLS policy SQL visible.

Note for the speaker: the team claim comes from `app_metadata`, which users cannot edit. The page also shows the `daily_spend` view, because materialized views do not honor RLS. This is the working design from the reference implementation (`reference/`), so you can say it is tested: 25 database tests cover it.

## 7. Step 5: Dashboard and alerts (0:30) [G]

> Step five is the dashboard itself. A web app reads through the API Supabase generates from the tables. Realtime pushes changed totals to the page, so numbers move without a refresh. A small function compares totals with each team's budget and posts to Slack or email when one is close. And if your analysts prefer their own tools, they can connect straight to Postgres.

On screen: Dashboard app, Data API, Slack / email, BI tools highlighted; TypeScript Realtime snippet visible.

## 8. Connected systems (0:20) [D]

> On the far side: the model providers feeding the nightly pull, Slack or email for budget alerts, and BI tools reading the same tables. Nothing here is migrated. Supabase sits beside what you run.

On screen: camera moves to the Connected systems column.

## 9. Where Supabase sits (0:25) [D]

> Count it up. Six of the eighteen components on this map run in one Supabase project: one Postgres database underneath, with the same security policies applying to the API, to Realtime and to storage. Built from separate services, this is a database, an ingestion service, a scheduler, an auth service and an API layer, each with its own credentials and access rules to keep consistent.

On screen: full map with all Supabase components highlighted. Check the "six of eighteen" count against the panel heading before recording; it is generated from the data.

## 10. Start (0:20) [D]

> To start, create a Supabase project, connect it to Cursor or Claude Code, and paste this prompt. It builds the first working slice: the table, the ingest function, the rollup and a seeded dashboard. Pawan, we would be glad to walk through it with your team.

On screen: starter prompt with Copy button. Click Copy once at the end.

---

## Recording notes

- Open the page, fill First name `Pawan`, Company `Cisco`, and the quote, then click **Hide for recording**.
- Capture at 1920x1080, light or dark theme (pick one and keep it).
- Advance with the right arrow key. Let the camera move finish (about one second) before the narration starts on each screen.
- Silent capture is timed to the table above; the voiceover is recorded separately and laid over it.

## Open questions before we record

1. Is Pawan's team the right audience, or does the video go wider at Cisco?
2. Gateway and identity provider: confirm both assumptions on screen 2, or reword.
3. Which providers does Cisco actually use? The map lists OpenAI, Anthropic and Amazon Bedrock as examples.
4. Should the closing line offer a call, a workshop, or something else?
