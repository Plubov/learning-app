-- Challenges: extra rubies for reaching targets in a day or a week.
--
-- The app calls points "rubies"; the database keeps the name points. A
-- challenge is a target over a period (today, or this week from Monday),
-- such as "review 20 flashcards today" or "reach the daily goal on 5 days
-- this week". Its progress is derived from what is already recorded
-- (daily_activity and focus_time), never sent by the app. (Those rows are
-- still writable by their owner, because count_activity runs as the
-- caller; locking them down is a separate change, needed before the shop.) Once the target
-- is reached the learner claims the reward; the claim is stored in
-- challenge_claims, at most once per challenge and period.
--
-- The balance of rubies is the sum of daily_activity.points plus the sum of
-- challenge_claims.rubies (later minus what was spent in the shop).
--
-- Days and weeks are counted in the learner's time zone (profiles.timezone,
-- which the app keeps up to date), so the database and the app agree on
-- which day it is.

-------------------------------------------------------------------------------
-- challenge_defs: the one place that lists the challenges.
--   key       name the app translates (challenge.<key>.title)
--   period    'day' or 'week' (Monday to Sunday)
--   target    what has to be reached, in the unit of the challenge
--   rubies    the reward
-------------------------------------------------------------------------------
create function public.challenge_defs()
returns table (key text, period text, target int, rubies int)
language sql
immutable
set search_path = ''
as $$
  values
    ('day_goal', 'day', 1, 10),        -- reach the daily goal
    ('day_cards', 'day', 20, 5),       -- review 20 flashcards
    ('day_focus', 'day', 25, 10),      -- 25 minutes of focus time
    ('week_goals', 'week', 5, 40),     -- daily goal reached on 5 days
    ('week_rubies', 'week', 500, 30),  -- earn 500 rubies (points)
    ('week_focus', 'week', 120, 30)    -- 2 hours of focus time
$$;

revoke execute on function public.challenge_defs() from public, anon;
grant execute on function public.challenge_defs() to authenticated;

-------------------------------------------------------------------------------
-- challenge_period_start: the first day of the current period of a
-- challenge ('day': today; 'week': this week's Monday), in the learner's
-- time zone. Null for an unknown challenge.
-------------------------------------------------------------------------------
create function public.challenge_period_start(p_challenge text)
returns date
language sql
stable
set search_path = ''
as $$
  with today as (
    select (now() at time zone coalesce(
              (select p.timezone from public.profiles p where p.user_id = (select auth.uid())),
              'UTC'))::date as d
  )
  select case c.period
           when 'day' then t.d
           else t.d - (extract(isodow from t.d)::int - 1)
         end
  from public.challenge_defs() c, today t
  where c.key = p_challenge;
$$;

revoke execute on function public.challenge_period_start(text) from public, anon;
grant execute on function public.challenge_period_start(text) to authenticated;

-------------------------------------------------------------------------------
-- challenge_progress: how far the learner is with a challenge in the period
-- that starts on p_from. Counts only the caller's own rows.
-------------------------------------------------------------------------------
create function public.challenge_progress(p_challenge text, p_from date)
returns int
language sql
stable
set search_path = ''
as $$
  with span as (
    select p_from as from_day,
           p_from + case c.period when 'day' then 1 else 7 end as to_day,
           coalesce((select p.timezone from public.profiles p
                     where p.user_id = (select auth.uid())), 'UTC') as tz
    from public.challenge_defs() c
    where c.key = p_challenge
  ),
  days as (
    select d.*
    from public.daily_activity d, span s
    where d.user_id = (select auth.uid())
      and d.local_date >= s.from_day and d.local_date < s.to_day
  ),
  focus as (
    select coalesce(sum(extract(epoch from (f.ended_at - f.started_at))), 0) / 60 as minutes
    from public.focus_time f, span s
    where f.user_id = (select auth.uid())
      and f.started_at >= s.from_day::timestamp at time zone s.tz
      and f.started_at < s.to_day::timestamp at time zone s.tz
  )
  select case p_challenge
    when 'day_goal' then (select count(*) from days where goal_met_at is not null)
    when 'week_goals' then (select count(*) from days where goal_met_at is not null)
    when 'day_cards' then (select coalesce(sum(reviews), 0) from days)
    when 'week_rubies' then (select coalesce(sum(points), 0) from days)
    when 'day_focus' then (select floor(minutes) from focus)
    when 'week_focus' then (select floor(minutes) from focus)
  end::int
  from span;
$$;

revoke execute on function public.challenge_progress(text, date) from public, anon;
grant execute on function public.challenge_progress(text, date) to authenticated;

-------------------------------------------------------------------------------
-- challenge_claims: rewards collected. Append-only, like review_events.
-------------------------------------------------------------------------------
create table public.challenge_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  challenge text not null,
  period_start date not null,     -- first day of the period it was reached in
  rubies int not null check (rubies > 0),
  claimed_at timestamptz not null default now(),
  unique (user_id, challenge, period_start)
);

alter table public.challenge_claims enable row level security;

-------------------------------------------------------------------------------
-- challenge_claimable: whether a claim is allowed: a known challenge, its
-- current period, the right reward and the target reached. Used by the
-- insert policy below, so a hand-made request cannot claim a reward that
-- the recorded activity does not cover.
-------------------------------------------------------------------------------
create function public.challenge_claimable(p_challenge text, p_period_start date, p_rubies int)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select p_period_start = public.challenge_period_start(c.key)
       and p_rubies = c.rubies
       and public.challenge_progress(c.key, p_period_start) >= c.target
    from public.challenge_defs() c
    where c.key = p_challenge
  ), false);
$$;

revoke execute on function public.challenge_claimable(text, date, int) from public, anon;
grant execute on function public.challenge_claimable(text, date, int) to authenticated;

-- Read and insert only; no update or delete policy (append-only).
create policy "challenge_claims: owner can read" on public.challenge_claims
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "challenge_claims: owner can insert a reached challenge" on public.challenge_claims
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.challenge_claimable(challenge, period_start, rubies)
  );

revoke update, delete on public.challenge_claims from authenticated, anon;

-------------------------------------------------------------------------------
-- challenges: every challenge with its current period, progress and
-- whether its reward has been claimed. What the app shows.
-------------------------------------------------------------------------------
create function public.challenges()
returns table (
  key text,
  period text,
  target int,
  rubies int,
  period_start date,
  progress int,
  claimed boolean
)
language sql
stable
set search_path = ''
as $$
  select c.key, c.period, c.target, c.rubies, s.start,
         public.challenge_progress(c.key, s.start),
         exists (select 1 from public.challenge_claims k
                 where k.user_id = (select auth.uid())
                   and k.challenge = c.key and k.period_start = s.start)
  from public.challenge_defs() c
  cross join lateral (select public.challenge_period_start(c.key) as start) s;
$$;

revoke execute on function public.challenges() from public, anon;
grant execute on function public.challenges() to authenticated;

-------------------------------------------------------------------------------
-- claim_challenge: collects the reward of a reached challenge in its
-- current period. Returns the rubies added. Fails with "challenge not
-- reached" before the target, and "already claimed" the second time.
-------------------------------------------------------------------------------
create function public.claim_challenge(p_challenge text)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_start date := public.challenge_period_start(p_challenge);
  v_rubies int;
begin
  select c.rubies into v_rubies from public.challenge_defs() c where c.key = p_challenge;
  if v_rubies is null then
    raise exception 'unknown challenge' using errcode = 'no_data_found';
  end if;
  if exists (select 1 from public.challenge_claims k
             where k.user_id = (select auth.uid())
               and k.challenge = p_challenge and k.period_start = v_start) then
    raise exception 'already claimed' using errcode = 'unique_violation';
  end if;
  if not public.challenge_claimable(p_challenge, v_start, v_rubies) then
    raise exception 'challenge not reached' using errcode = 'check_violation';
  end if;
  insert into public.challenge_claims (challenge, period_start, rubies)
  values (p_challenge, v_start, v_rubies);
  return v_rubies;
end;
$$;

revoke execute on function public.claim_challenge(text) from public, anon;
grant execute on function public.claim_challenge(text) to authenticated;
