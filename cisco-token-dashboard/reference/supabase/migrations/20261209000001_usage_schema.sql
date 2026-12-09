-- AI token usage: events, prices, rollups, totals, and the access model.
-- Access model: the team a user belongs to is read from app_metadata.team in the
-- JWT (app_metadata is writable only by the server, unlike user_metadata).
-- app_metadata.app_role = 'finance' reads every team.

create extension if not exists pg_cron with schema pg_catalog;

-- Not exposed through the Data API (only "public" is). Holds partitions and the raw rollup.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ------------------------------------------------------------------ prices
create table public.model_prices (
  id bigint generated always as identity primary key,
  provider text not null,
  model text not null,
  input_usd_per_mtok numeric(12, 6) not null,
  output_usd_per_mtok numeric(12, 6) not null,
  effective_from timestamptz not null,
  unique (provider, model, effective_from)
);
alter table public.model_prices enable row level security;
revoke all on public.model_prices from anon, authenticated;

-- ------------------------------------------------------------------ events
create table public.usage_events (
  at timestamptz not null default now(),
  request_id text not null,
  team text not null,
  user_id uuid,
  provider text not null,
  model text not null,
  input_tokens int not null check (input_tokens >= 0),
  output_tokens int not null check (output_tokens >= 0),
  cost_usd numeric(12, 6),
  price_id bigint references public.model_prices (id),
  -- A unique constraint on a partitioned table must include the partition key.
  primary key (request_id, at)
) partition by range (at);

alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;
grant select on public.usage_events to authenticated;

create policy "own team or finance" on public.usage_events
  for select to authenticated
  using (
    team = (select auth.jwt() -> 'app_metadata' ->> 'team')
    or (select auth.jwt() -> 'app_metadata' ->> 'app_role') = 'finance'
  );

-- Day partitions (UTC) live in "private" so the API cannot reach them without the parent's RLS.
create function public.ensure_usage_partition(p_day date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  part text := 'usage_events_p' || to_char(p_day, 'YYYYMMDD');
begin
  if to_regclass('private.' || part) is null then
    begin
      execute format(
        'create table private.%I partition of public.usage_events for values from (%L) to (%L)',
        part,
        (p_day::timestamp at time zone 'UTC'),
        ((p_day + 1)::timestamp at time zone 'UTC'));
      execute format('revoke all on private.%I from public, anon, authenticated', part);
    exception when duplicate_table then
      null; -- a concurrent ingest created it first
    end;
  end if;
end;
$$;

-- One call per event: make sure the day exists, price it, insert once.
create function public.ingest_usage_event(
  p_at timestamptz, p_request_id text, p_team text, p_user_id uuid,
  p_provider text, p_model text, p_input_tokens int, p_output_tokens int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price public.model_prices%rowtype;
begin
  perform public.ensure_usage_partition((p_at at time zone 'UTC')::date);

  select * into v_price
  from public.model_prices
  where provider = p_provider and model = p_model and effective_from <= p_at
  order by effective_from desc
  limit 1;

  insert into public.usage_events
    (at, request_id, team, user_id, provider, model, input_tokens, output_tokens, cost_usd, price_id)
  values (
    p_at, p_request_id, p_team, p_user_id, p_provider, p_model, p_input_tokens, p_output_tokens,
    case when v_price.id is null then null
         else round((p_input_tokens * v_price.input_usd_per_mtok
                   + p_output_tokens * v_price.output_usd_per_mtok) / 1000000.0, 6) end,
    v_price.id
  )
  on conflict (request_id, at) do nothing;
end;
$$;

-- ----------------------------------------------------------------- rollups
create materialized view private.daily_spend_mv as
select
  (date_trunc('day', at at time zone 'UTC'))::date as day,
  team, provider, model,
  sum(input_tokens)::bigint as input_tokens,
  sum(output_tokens)::bigint as output_tokens,
  coalesce(sum(cost_usd), 0)::numeric(14, 6) as cost_usd,
  count(*)::bigint as calls
from public.usage_events
group by 1, 2, 3, 4;

create unique index daily_spend_mv_key on private.daily_spend_mv (day, team, provider, model);
revoke all on private.daily_spend_mv from public, anon, authenticated;

-- Materialized views do not honor RLS, so the API reads this view instead. It runs
-- with its owner's rights on purpose and applies the same team rule as the policy above.
create view public.daily_spend as
select * from private.daily_spend_mv
where team = (select auth.jwt() -> 'app_metadata' ->> 'team')
   or (select auth.jwt() -> 'app_metadata' ->> 'app_role') = 'finance';
revoke all on public.daily_spend from anon, authenticated;
grant select on public.daily_spend to authenticated;

-- Small table the dashboard subscribes to, so Realtime never streams raw events.
create table public.team_totals (
  team text primary key,
  month_start date not null,
  input_tokens bigint not null,
  output_tokens bigint not null,
  cost_usd numeric(14, 6) not null,
  updated_at timestamptz not null default now()
);
alter table public.team_totals enable row level security;
revoke all on public.team_totals from anon, authenticated;
grant select on public.team_totals to authenticated;

create policy "own team or finance" on public.team_totals
  for select to authenticated
  using (
    team = (select auth.jwt() -> 'app_metadata' ->> 'team')
    or (select auth.jwt() -> 'app_metadata' ->> 'app_role') = 'finance'
  );

alter publication supabase_realtime add table public.team_totals;

create function public.refresh_rollups()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  refresh materialized view concurrently private.daily_spend_mv;

  delete from public.team_totals where month_start <> v_month::date;

  insert into public.team_totals (team, month_start, input_tokens, output_tokens, cost_usd, updated_at)
  select team, v_month::date, sum(input_tokens), sum(output_tokens),
         coalesce(sum(cost_usd), 0), now()
  from public.usage_events
  where at >= v_month and at < v_month + interval '1 month'
  group by team
  on conflict (team) do update
    set month_start = excluded.month_start,
        input_tokens = excluded.input_tokens,
        output_tokens = excluded.output_tokens,
        cost_usd = excluded.cost_usd,
        updated_at = excluded.updated_at;
end;
$$;

-- ------------------------------------------------------------------- locks
revoke execute on function public.ensure_usage_partition(date) from public, anon, authenticated;
revoke execute on function public.ingest_usage_event(timestamptz, text, text, uuid, text, text, int, int)
  from public, anon, authenticated;
revoke execute on function public.refresh_rollups() from public, anon, authenticated;
grant execute on function public.ensure_usage_partition(date) to service_role;
grant execute on function public.ingest_usage_event(timestamptz, text, text, uuid, text, text, int, int) to service_role;
grant execute on function public.refresh_rollups() to service_role;

-- --------------------------------------------------------------- schedules
select cron.schedule('refresh-rollups', '0 * * * *', $$select public.refresh_rollups()$$);
select cron.schedule(
  'create-usage-partitions', '5 0 * * *',
  $$select public.ensure_usage_partition(d::date)
    from generate_series(current_date, current_date + 7, interval '1 day') d$$
);
