-- The new Focus tab: a time goal per day or per week for every course and
-- project, and all study time counting towards it (see "Focus" in SPEC.md).

-- A goal is either per day or per week, never both; both null = no goal.
alter table public.courses
  add column daily_minutes int check (daily_minutes between 5 and 1440),
  add constraint courses_one_time_goal check (daily_minutes is null or weekly_minutes is null);

-------------------------------------------------------------------------------
-- study_days: all study time per course and day since p_from, in the
-- device's time zone: timer time (focus_time, which long exercise sessions
-- also write) plus the answer time of flashcards, lessons and exercises
-- (review_events.duration_ms, at most 5 minutes per answer).
--
-- An answer given while the timer ran on the same course is left out: its
-- time is already in the timer's.
--
-- security invoker (the default): only the caller's own rows count.
-------------------------------------------------------------------------------
create function public.study_days(p_time_zone text, p_from date)
returns table (course_id uuid, local_date date, ms bigint)
language sql
stable
set search_path = ''
as $$
  select s.course_id, s.local_date, sum(s.ms)::bigint
  from (
    select f.course_id,
           (f.started_at at time zone p_time_zone)::date as local_date,
           extract(epoch from (f.ended_at - f.started_at)) * 1000 as ms
    from public.focus_time f
    where f.started_at >= p_from::timestamp at time zone p_time_zone
    union all
    select c.id,
           (e.reviewed_at at time zone p_time_zone)::date,
           least(e.duration_ms, 300000)
    from public.review_events e
    join public.items i on i.id = e.item_id
    join public.courses c on c.deck_id = i.deck_id
    where e.reviewed_at >= p_from::timestamp at time zone p_time_zone
      and e.duration_ms is not null
      and not exists (select 1 from public.focus_time f
                      where f.course_id = c.id
                        and e.reviewed_at between f.started_at and f.ended_at)
  ) s
  group by s.course_id, s.local_date;
$$;

revoke execute on function public.study_days(text, date) from public, anon;
grant execute on function public.study_days(text, date) to authenticated;

-- As before, except that answers given while the timer ran are left out
-- here too, so the total of a course counts no time twice.
create or replace function public.course_time(p_course_id uuid)
returns table (timer_ms bigint, lesson_ms bigint, review_ms bigint)
language sql
stable
set search_path = ''
as $$
  with answers as (
    select e.card_id, least(e.duration_ms, 300000) as ms
    from public.review_events e
    join public.items i on i.id = e.item_id
    join public.courses c on c.deck_id = i.deck_id
    where c.id = p_course_id
      -- least() skips nulls: without this an answer without a time counted 5 minutes.
      and e.duration_ms is not null
      and not exists (select 1 from public.focus_time f
                      where f.course_id = p_course_id
                        and e.reviewed_at between f.started_at and f.ended_at)
  )
  select
    (select coalesce(sum(extract(epoch from (f.ended_at - f.started_at)) * 1000), 0)::bigint
       from public.focus_time f
      where f.course_id = p_course_id),
    (select coalesce(sum(a.ms), 0)::bigint from answers a where a.card_id is null),
    (select coalesce(sum(a.ms), 0)::bigint from answers a where a.card_id is not null);
$$;
