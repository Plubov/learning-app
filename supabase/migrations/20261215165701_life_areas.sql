-- Areas of life (see "Statistics" in SPEC.md): every project, course and
-- deck can belong to one area (university, health, business, ...), and each
-- learner picks 5 areas to work on. The statistics page shows a spider
-- chart with those 5 areas: time spent and milestones reached in the last
-- 30 days.
--
-- The list of areas is fixed; the app has the same list with names and
-- icons in src/lib/areas.ts.

create function public.life_areas()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'university', 'languages', 'health', 'fitness', 'business',
    'career', 'finance', 'creativity', 'relationships', 'growth'
  ]::text[];
$$;

-- A learner's choice: exactly 5 different areas from the list.
create function public.is_area_choice(p_areas text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(p_areas) = 5
     and p_areas <@ public.life_areas()
     and (select count(distinct a) from unnest(p_areas) as a) = 5;
$$;

-- null = no area (not on the chart).
alter table public.courses
  add column area text check (area = any (public.life_areas()));

-- Only used for decks without a course; a course's deck counts for the
-- course's area.
alter table public.decks
  add column area text check (area = any (public.life_areas()));

-- null = not chosen yet: the app asks for them before anything else.
alter table public.profiles
  add column areas text[] check (areas is null or public.is_area_choice(areas));

-- Time and milestones per area since p_since (the app passes 30 days ago).
--   time_ms: focus timer time (by start), plus answer time of lessons and
--     flashcard reviews, each answer counted at most 5 minutes, as in
--     course_time(). Flashcards count for the area of the deck's course,
--     or else the deck's own area.
--   milestones: project milestones reached plus course lessons completed
--     (lessons.completed_at is set only the first time).
-- Areas without any time or milestone are left out.
--
-- security invoker (the default): the caller's row level security applies,
-- so only the caller's own rows are counted.
create function public.area_stats(p_since timestamptz)
returns table (area text, time_ms bigint, milestones int)
language sql
stable
set search_path = ''
as $$
  with times as (
    select c.area, extract(epoch from (f.ended_at - f.started_at)) * 1000 as ms
      from public.focus_time f
      join public.courses c on c.id = f.course_id
     where f.started_at >= p_since
    union all
    select c.area, least(coalesce(e.duration_ms, 0), 300000)
      from public.review_events e
      join public.lessons l on l.id = e.lesson_id
      join public.courses c on c.id = l.course_id
     where e.reviewed_at >= p_since
    union all
    select coalesce(
             (select c.area from public.courses c
               where c.deck_id = d.id and c.area is not null
               limit 1),
             d.area),
           least(coalesce(e.duration_ms, 0), 300000)
      from public.review_events e
      join public.items i on i.id = e.item_id
      join public.decks d on d.id = i.deck_id
     where e.card_id is not null
       and e.reviewed_at >= p_since
  ),
  marks as (
    select c.area
      from public.milestones m
      join public.courses c on c.id = m.course_id
     where m.reached_at >= p_since
    union all
    select c.area
      from public.lessons l
      join public.courses c on c.id = l.course_id
     where l.completed_at >= p_since
  ),
  by_time as (
    select t.area, sum(t.ms)::bigint as ms from times t where t.area is not null group by t.area
  ),
  by_marks as (
    select m.area, count(*)::int as n from marks m where m.area is not null group by m.area
  )
  select coalesce(t.area, m.area), coalesce(t.ms, 0), coalesce(m.n, 0)
    from by_time t
    full join by_marks m on m.area = t.area;
$$;

revoke execute on function public.area_stats(timestamptz) from public, anon;
grant execute on function public.area_stats(timestamptz) to authenticated;
