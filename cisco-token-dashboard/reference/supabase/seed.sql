-- Sample data for the demo: 30 days of usage for four teams. Deterministic.
-- Prices are illustrative placeholders, not any provider's real rates.
insert into public.model_prices (provider, model, input_usd_per_mtok, output_usd_per_mtok, effective_from) values
  ('openai',    'gpt-large',    5.00, 15.00, '2026-01-01'),
  ('openai',    'gpt-small',    0.15,  0.60, '2026-01-01'),
  ('anthropic', 'claude-large', 3.00, 15.00, '2026-01-01'),
  ('anthropic', 'claude-small', 0.25,  1.25, '2026-01-01'),
  ('bedrock',   'titan-text',   0.50,  1.50, '2026-01-01');

do $$
declare
  teams text[] := array['platform-eng', 'security-ops', 'data-science', 'support-ai'];
  weight numeric[] := array[1.0, 0.5, 1.6, 0.8];
  models text[][] := array[
    ['openai', 'gpt-large'], ['openai', 'gpt-small'],
    ['anthropic', 'claude-large'], ['anthropic', 'claude-small'], ['bedrock', 'titan-text']];
  d int; t int; m int; e int; n int := 0;
begin
  perform setseed(0.42);
  for d in 0..29 loop
    for t in 1..array_length(teams, 1) loop
      for m in 1..array_length(models, 1) loop
        for e in 1..greatest(1, round(6 * weight[t] * random())::int) loop
          n := n + 1;
          perform public.ingest_usage_event(
            date_trunc('day', now()) - make_interval(days => d) + make_interval(secs => floor(random() * 86000)),
            'seed-' || n, teams[t], null, models[m][1], models[m][2],
            (200 + random() * 6000)::int, (50 + random() * 1800)::int);
        end loop;
      end loop;
    end loop;
  end loop;
  perform public.refresh_rollups();
end $$;
