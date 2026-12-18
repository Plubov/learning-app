-- Rewards that keep learners coming back (see "Rewards" in SPEC.md):
--
-- 1. Lucky answers: a right answer sometimes earns its rubies twice. The
--    database decides it (random, about 1 in 8) and stores the extra
--    rubies with the answer (review_events.bonus_points), so the day's
--    points can still be rebuilt from the events.
-- 2. Streak freezes: a missed day can be covered by a freeze, so the streak
--    goes on. Freezes are earned (one per 7 days in a row with the goal
--    met, at most 2 held; the app counts them, src/lib/streak.ts) and used
--    by the app on the first visit after a missed day. A used freeze is a
--    row in streak_freezes.
-- 3. Weekly streak: instead of every day, the goal can be "N days a week"
--    (profiles.streak_mode, profiles.weekly_days); the app counts weeks.
-- 4. Achievements: milestones (words learned, streak, rubies, lessons,
--    focus time, lucky answers), each with a ruby reward, unlocked once.
--    Like challenges, progress is derived from what is recorded, never sent
--    by the app.
--
-- The functions keep their parameters; record_review and
-- record_quiz_answer return one more key, "bonus" (extra rubies of this
-- answer, usually 0), so the published app keeps working.
--
-- The ruby balance is now the sum of daily_activity.points (which includes
-- the lucky extra rubies), challenge_claims.rubies and achievements.rubies.

-------------------------------------------------------------------------------
-- 1. Lucky answers
-------------------------------------------------------------------------------
alter table public.review_events
  add column bonus_points int not null default 0 check (bonus_points between 0 and 100);

-- The extra rubies of an answer worth p_points: the same again about one
-- time in eight, otherwise none. Answers worth nothing (wrong) get nothing.
create function public.lucky_bonus(p_points int)
returns int
language sql
volatile
set search_path = ''
as $$
  select case when p_points > 0 and random() < 0.125 then p_points else 0 end;
$$;

revoke execute on function public.lucky_bonus(int) from public, anon;
grant execute on function public.lucky_bonus(int) to authenticated;

create or replace function public.record_review(
  p_card_id uuid,
  p_rating smallint,
  p_reviewed_at timestamptz,
  p_schedule jsonb,
  p_correct boolean default null,
  p_response jsonb default null,
  p_duration_ms int default null,
  p_device_id text default null,
  p_time_zone text default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_item_id uuid;
  v_card_type text;
  v_new_items int;
  v_points int;
  v_bonus int;
begin
  update public.cards set
    due_at = (p_schedule ->> 'due_at')::timestamptz,
    last_review_at = (p_schedule ->> 'last_review_at')::timestamptz,
    stability = (p_schedule ->> 'stability')::double precision,
    stability_fast = (p_schedule ->> 'stability_fast')::double precision,
    difficulty = (p_schedule ->> 'difficulty')::double precision,
    scheduled_days = (p_schedule ->> 'scheduled_days')::double precision,
    learning_step = (p_schedule ->> 'learning_step')::int,
    state = (p_schedule ->> 'state')::smallint,
    schedule_status = p_schedule ->> 'schedule_status',
    reps = (p_schedule ->> 'reps')::int,
    lapses = (p_schedule ->> 'lapses')::int
  where id = p_card_id
  returning item_id, card_type into v_item_id, v_card_type;

  if v_item_id is null then
    raise exception 'card not found' using errcode = 'no_data_found';
  end if;

  v_points := public.event_points(v_card_type, null, p_rating, p_correct);
  v_bonus := public.lucky_bonus(v_points);

  insert into public.review_events
    (card_id, item_id, rating, correct, response, duration_ms, reviewed_at, device_id, bonus_points)
  values
    (p_card_id, v_item_id, p_rating, p_correct, p_response, p_duration_ms, p_reviewed_at, p_device_id, v_bonus);

  update public.items set introduced_at = p_reviewed_at
  where id = v_item_id and introduced_at is null;
  get diagnostics v_new_items = row_count;

  return public.count_activity(
    p_reviewed_at, p_time_zone, 1, v_new_items, p_duration_ms, v_points + v_bonus)
    || jsonb_build_object('bonus', v_bonus);
end;
$$;

create or replace function public.record_quiz_answer(
  p_lesson_id uuid,
  p_item_id uuid,
  p_correct boolean,
  p_response jsonb,
  p_reviewed_at timestamptz,
  p_duration_ms int default null,
  p_device_id text default null,
  p_time_zone text default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_points int;
  v_bonus int;
begin
  if not exists (select 1 from public.items i
                 where i.id = p_item_id and i.lesson_id = p_lesson_id) then
    raise exception 'item does not belong to the lesson' using errcode = 'no_data_found';
  end if;

  v_points := public.event_points(null, p_response ->> 'exercise', null, p_correct);
  v_bonus := public.lucky_bonus(v_points);

  insert into public.review_events
    (lesson_id, item_id, rating, correct, response, duration_ms, reviewed_at, device_id, bonus_points)
  values
    (p_lesson_id, p_item_id, case when p_correct then 3 else 1 end, p_correct, p_response,
     p_duration_ms, p_reviewed_at, p_device_id, v_bonus);

  return public.count_activity(
    p_reviewed_at, p_time_zone, 0, 0, p_duration_ms, v_points + v_bonus)
    || jsonb_build_object('bonus', v_bonus);
end;
$$;

-------------------------------------------------------------------------------
-- 2. Streak freezes: one row per missed day that a freeze covered.
-- Append-only. The insert policy accepts only a day before today (in the
-- learner's time zone) whose goal was not met. How many freezes a learner
-- holds is counted by the app (src/lib/streak.ts); like daily_activity,
-- this is not locked down against hand-made requests yet (needed before
-- the shop).
-------------------------------------------------------------------------------
create table public.streak_freezes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,          -- the missed day it covers
  used_at timestamptz not null default now(),
  unique (user_id, local_date)
);

alter table public.streak_freezes enable row level security;

create function public.freeze_allowed(p_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_date < (now() at time zone coalesce(
           (select p.timezone from public.profiles p where p.user_id = (select auth.uid())),
           'UTC'))::date
     and not exists (select 1 from public.daily_activity d
                     where d.user_id = (select auth.uid())
                       and d.local_date = p_date and d.goal_met_at is not null);
$$;

revoke execute on function public.freeze_allowed(date) from public, anon;
grant execute on function public.freeze_allowed(date) to authenticated;

create policy "streak_freezes: owner can read" on public.streak_freezes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "streak_freezes: owner can cover a missed day" on public.streak_freezes
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.freeze_allowed(local_date));

revoke update, delete on public.streak_freezes from authenticated, anon;

-------------------------------------------------------------------------------
-- 3. Weekly streak settings.
-------------------------------------------------------------------------------
alter table public.profiles
  add column streak_mode text not null default 'daily' check (streak_mode in ('daily', 'weekly')),
  add column weekly_days smallint not null default 5 check (weekly_days between 1 and 7);

-------------------------------------------------------------------------------
-- 4. Achievements
-------------------------------------------------------------------------------

-- achievement_defs: the one place that lists the achievements.
--   key      name the app translates (achievement.<key>)
--   measure  what is counted (see achievement_progress)
--   target   how much of it unlocks the achievement
--   rubies   the reward
create function public.achievement_defs()
returns table (key text, measure text, target int, rubies int)
language sql
immutable
set search_path = ''
as $$
  values
    ('words_10', 'words', 10, 10),
    ('words_50', 'words', 50, 25),
    ('words_100', 'words', 100, 50),
    ('words_250', 'words', 250, 75),
    ('words_500', 'words', 500, 100),
    ('words_1000', 'words', 1000, 200),
    ('streak_3', 'streak', 3, 10),
    ('streak_7', 'streak', 7, 25),
    ('streak_30', 'streak', 30, 100),
    ('streak_100', 'streak', 100, 300),
    ('streak_365', 'streak', 365, 1000),
    ('lessons_1', 'lessons', 1, 10),
    ('lessons_10', 'lessons', 10, 50),
    ('lessons_50', 'lessons', 50, 150),
    ('rubies_1000', 'rubies', 1000, 50),
    ('rubies_10000', 'rubies', 10000, 200),
    ('focus_10', 'focus_hours', 10, 50),
    ('focus_100', 'focus_hours', 100, 250),
    ('lucky_10', 'lucky', 10, 25)
$$;

revoke execute on function public.achievement_defs() from public, anon;
grant execute on function public.achievement_defs() to authenticated;

-- achievement_measure: the learner's current value of a measure.
--   words        items introduced (shown in a lesson or a review)
--   streak       longest run of days with the goal met or covered by a freeze
--   lessons      lessons finished at least once
--   rubies       rubies earned by answers (daily_activity.points)
--   focus_hours  whole hours of focus time
--   lucky        lucky answers (review_events with bonus_points)
create function public.achievement_measure(p_measure text)
returns int
language sql
stable
set search_path = ''
as $$
  select case p_measure
    when 'words' then (
      select count(*) from public.items i
      where i.user_id = (select auth.uid()) and i.introduced_at is not null)
    when 'streak' then (
      with days as (
        select d.local_date as day from public.daily_activity d
        where d.user_id = (select auth.uid()) and d.goal_met_at is not null
        union
        select f.local_date from public.streak_freezes f
        where f.user_id = (select auth.uid())
      ),
      runs as (
        select day - (row_number() over (order by day))::int as run from days
      )
      select coalesce(max(n), 0) from (select count(*) as n from runs group by run) r)
    when 'lessons' then (
      select count(*) from public.lessons l
      where l.user_id = (select auth.uid()) and l.completed_at is not null)
    when 'rubies' then (
      select coalesce(sum(d.points), 0) from public.daily_activity d
      where d.user_id = (select auth.uid()))
    when 'focus_hours' then (
      select floor(coalesce(sum(extract(epoch from (f.ended_at - f.started_at))), 0) / 3600)
      from public.focus_time f
      where f.user_id = (select auth.uid()) and f.ended_at is not null)
    when 'lucky' then (
      select count(*) from public.review_events e
      where e.user_id = (select auth.uid()) and e.bonus_points > 0)
  end::int;
$$;

revoke execute on function public.achievement_measure(text) from public, anon;
grant execute on function public.achievement_measure(text) to authenticated;

-- achievements: unlocked ones. Append-only, like challenge_claims.
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  achievement text not null,
  rubies int not null check (rubies >= 0),
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement)
);

alter table public.achievements enable row level security;

-- Whether an unlock is allowed: a known achievement, the right reward and
-- the target reached by the recorded activity.
create function public.achievement_reached(p_achievement text, p_rubies int)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select p_rubies = a.rubies and public.achievement_measure(a.measure) >= a.target
    from public.achievement_defs() a
    where a.key = p_achievement
  ), false);
$$;

revoke execute on function public.achievement_reached(text, int) from public, anon;
grant execute on function public.achievement_reached(text, int) to authenticated;

create policy "achievements: owner can read" on public.achievements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "achievements: owner can unlock a reached achievement" on public.achievements
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.achievement_reached(achievement, rubies)
  );

revoke update, delete on public.achievements from authenticated, anon;

-- achievement_list: every achievement with the learner's progress and when
-- it was unlocked (null = not yet). What the app shows.
create function public.achievement_list()
returns table (key text, measure text, target int, rubies int, progress int, unlocked_at timestamptz)
language sql
stable
set search_path = ''
as $$
  with m as (
    select distinct a.measure, public.achievement_measure(a.measure) as value
    from public.achievement_defs() a
  )
  select a.key, a.measure, a.target, a.rubies, m.value,
         (select u.unlocked_at from public.achievements u
          where u.user_id = (select auth.uid()) and u.achievement = a.key)
  from public.achievement_defs() a
  join m on m.measure = a.measure;
$$;

revoke execute on function public.achievement_list() from public, anon;
grant execute on function public.achievement_list() to authenticated;

-- unlock_achievements: unlocks every reached achievement not unlocked yet
-- and returns those (key and rubies), for the app to celebrate.
create function public.unlock_achievements()
returns table (key text, rubies int)
language plpgsql
set search_path = ''
as $$
begin
  return query
  with added as (
    insert into public.achievements (achievement, rubies)
    select l.key, l.rubies
    from public.achievement_list() l
    where l.unlocked_at is null and l.progress >= l.target
    on conflict (user_id, achievement) do nothing
    returning achievements.achievement, achievements.rubies
  )
  select added.achievement, added.rubies from added;
end;
$$;

revoke execute on function public.unlock_achievements() from public, anon;
grant execute on function public.unlock_achievements() to authenticated;
