begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- ---------------------------------------------------------------- structure
select has_table('public', 'usage_events', 'usage_events exists');
select is(
  (select relkind::text from pg_class where oid = 'public.usage_events'::regclass),
  'p', 'usage_events is range partitioned');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.usage_events'::regclass),
  'RLS is enabled on usage_events');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.team_totals'::regclass),
  'RLS is enabled on team_totals');
select is(
  (select count(*)::int from pg_indexes
    where schemaname = 'private' and tablename = 'daily_spend_mv' and indexdef like 'CREATE UNIQUE%'),
  1, 'rollup has a unique index, so it can refresh concurrently');
select is(
  (select count(*)::int from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'team_totals'),
  1, 'team_totals is published to Realtime');
select is(
  (select count(*)::int from cron.job
    where jobname in ('refresh-rollups', 'create-usage-partitions')),
  2, 'both schedules exist');

-- ------------------------------------------------------------------- ingest
insert into public.model_prices (provider, model, input_usd_per_mtok, output_usd_per_mtok, effective_from)
values ('openai', 'test-model', 3.00, 15.00, '2020-01-01');

select public.ingest_usage_event(now(), 'a1', 'team-a', null, 'openai', 'test-model', 1000, 500);
select public.ingest_usage_event(now(), 'a2', 'team-a', null, 'openai', 'test-model', 1000, 500);
select public.ingest_usage_event(now(), 'a3', 'team-a', null, 'openai', 'unpriced-model', 10, 10);
select public.ingest_usage_event(now(), 'b1', 'team-b', null, 'openai', 'test-model', 1000, 500);
select public.ingest_usage_event('2031-01-01 12:00+00', 'b2', 'team-b', null, 'openai', 'test-model', 1, 1);
-- replaying the same event must not double count
select public.ingest_usage_event(now(), 'a1', 'team-a', null, 'openai', 'test-model', 1000, 500);

select is((select count(*)::int from public.usage_events), 5, 'ingest is idempotent on (request_id, at)');
select is(
  (select cost_usd from public.usage_events where request_id = 'a1'),
  0.010500::numeric, 'cost is computed from the price table at ingest');
select isnt(
  (select price_id from public.usage_events where request_id = 'a1'),
  null, 'the price version used is stored');
select is(
  (select cost_usd from public.usage_events where request_id = 'a3'),
  null, 'an unpriced model is stored with null cost, not rejected');
select has_table('private', 'usage_events_p20310101', 'a missing day partition is created on demand');

select public.refresh_rollups();

-- --------------------------------------------------------------- team-a user
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","app_metadata":{"team":"team-a"}}', true);

select is((select count(*)::int from public.usage_events), 3, 'team-a sees only team-a events');
select is((select count(*)::int from public.daily_spend where team <> 'team-a'), 0, 'daily_spend hides other teams');
select cmp_ok((select count(*)::int from public.daily_spend), '>', 0, 'daily_spend shows own team');
select is((select count(*)::int from public.team_totals), 1, 'team_totals shows one row for team-a');
select is((select cost_usd from public.team_totals where team = 'team-a'), 0.021000::numeric,
  'team-a month to date cost is the sum of its priced events');
select throws_ok($$select * from private.daily_spend_mv$$, '42501', null,
  'the raw rollup is not readable by users');
select throws_ok(
  $$insert into public.usage_events (request_id, team, provider, model, input_tokens, output_tokens)
    values ('x', 'team-a', 'openai', 'm', 1, 1)$$,
  '42501', null, 'users cannot insert events directly');
select throws_ok($$select public.refresh_rollups()$$, '42501', null, 'users cannot trigger a refresh');

-- --------------------------------------------------------------- team-b user
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","app_metadata":{"team":"team-b"}}', true);
select is((select count(*)::int from public.usage_events), 2, 'team-b sees only team-b events');

-- ------------------------------------------------- user with no team claim
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","app_metadata":{}}', true);
select is((select count(*)::int from public.usage_events), 0, 'a user with no team sees nothing');

-- ------------------------------------------------------------ finance user
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","app_metadata":{"app_role":"finance"}}', true);
select is((select count(*)::int from public.usage_events), 5, 'finance sees every event');
select is((select count(distinct team)::int from public.daily_spend), 2, 'finance sees every team in daily_spend');

-- --------------------------------------------------------------------- anon
reset role;
set local role anon;
select throws_ok($$select * from public.usage_events$$, '42501', null, 'anon has no access');

select * from finish();
rollback;
