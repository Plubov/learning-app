-- The total-time banner of project and course pages (see "Focus: projects"
-- in SPEC.md): all time ever spent on one project or course, split into
-- focus timer time, lesson answer time and flashcard review time.
--
-- Lesson and flashcard time is the answer time stored with each answer
-- (review_events.duration_ms: from showing the question to answering), so
-- reading a lesson's explanation is not in it. One answer counts at most
-- 5 minutes: a card left open while the learner was away is not study time.
--
-- security invoker (the default): the caller's row level security applies,
-- so another user's course gives zeros.

create function public.course_time(p_course_id uuid)
returns table (timer_ms bigint, lesson_ms bigint, review_ms bigint)
language sql
stable
set search_path = ''
as $$
  select
    (select coalesce(sum(extract(epoch from (f.ended_at - f.started_at)) * 1000), 0)::bigint
       from public.focus_time f
      where f.course_id = p_course_id),
    (select coalesce(sum(least(e.duration_ms, 300000)), 0)::bigint
       from public.review_events e
       join public.lessons l on l.id = e.lesson_id
      where l.course_id = p_course_id),
    (select coalesce(sum(least(e.duration_ms, 300000)), 0)::bigint
       from public.review_events e
       join public.items i on i.id = e.item_id
       join public.courses c on c.deck_id = i.deck_id
      where c.id = p_course_id
        and e.card_id is not null);
$$;

revoke execute on function public.course_time(uuid) from public, anon;
grant execute on function public.course_time(uuid) to authenticated;
