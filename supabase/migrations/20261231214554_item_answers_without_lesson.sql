-- Exercise answers about words the learner added (no lesson).
--
-- The Gym of a course also trains items from "Add words", which belong to no
-- lesson. Until now their answers could not be stored: an event needed a card
-- or a lesson. Now an exercise answer about such an item is stored with
-- neither; item_id (never null) says what it is about.
--
-- So: card_id set = card review; card_id null = exercise answer, with the
-- lesson when the item has one.

alter table public.review_events drop constraint review_events_card_or_lesson;
alter table public.review_events
  add constraint review_events_card_or_lesson check (card_id is null or lesson_id is null);

-- As before, except that p_lesson_id may be null for an item without a
-- lesson. An item of a lesson must still come with that lesson. Same
-- parameters, so the published app keeps working.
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
                 where i.id = p_item_id and i.lesson_id is not distinct from p_lesson_id) then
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

-- As before, except that lesson_ms also counts exercise answers about items
-- without a lesson: it goes through the item's deck instead of the lesson.
create or replace function public.course_time(p_course_id uuid)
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
       join public.items i on i.id = e.item_id
       join public.courses c on c.deck_id = i.deck_id
      where c.id = p_course_id
        and e.card_id is null),
    (select coalesce(sum(least(e.duration_ms, 300000)), 0)::bigint
       from public.review_events e
       join public.items i on i.id = e.item_id
       join public.courses c on c.deck_id = i.deck_id
      where c.id = p_course_id
        and e.card_id is not null);
$$;
