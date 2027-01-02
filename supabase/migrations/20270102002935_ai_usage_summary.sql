-- The cost overview (Settings → AI costs): the caller's AI calls since a
-- moment, added up per model and task. Added up here, because the API
-- returns at most 1000 rows, which a busy month can pass.
--
-- security invoker (the default): row level security applies, so only the
-- caller's own calls count.
create function public.ai_usage_summary(p_since timestamptz)
returns table (
  model text,
  task text,
  calls bigint,
  failed bigint,
  cost numeric,         -- US dollars, of the calls whose price is known
  unpriced bigint,      -- calls without a known price
  last_error text,      -- why the latest failed call failed; null without failures
  last_error_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select u.model, u.task,
         count(*),
         count(*) filter (where not u.ok),
         coalesce(sum(u.cost_estimate), 0),
         count(*) filter (where u.cost_estimate is null),
         (array_agg(u.error order by u.created_at desc) filter (where not u.ok))[1],
         max(u.created_at) filter (where not u.ok)
  from public.ai_usage u
  where u.created_at >= p_since
  group by u.model, u.task;
$$;

revoke execute on function public.ai_usage_summary(timestamptz) from public, anon;
grant execute on function public.ai_usage_summary(timestamptz) to authenticated;
