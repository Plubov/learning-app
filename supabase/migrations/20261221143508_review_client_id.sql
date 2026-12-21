-------------------------------------------------------------------------------
-- Reviews made offline: the app keeps them in an outbox on the device and
-- sends them when the connection is back. On a weak connection a review can
-- reach the database while the answer to the app gets lost; the app then
-- sends it again. Each review therefore carries an id made on the device
-- (client_id): a review whose id is already stored is not saved a second
-- time, and nothing else happens (no schedule change, no points).
-------------------------------------------------------------------------------

alter table public.review_events add column client_id uuid;

-- One review per device id and user; older reviews have none.
create unique index review_events_user_id_client_id_idx
  on public.review_events (user_id, client_id)
  where client_id is not null;

-- A new last parameter, so the old signature is dropped first: two
-- functions with the same name would make the API's call ambiguous.
drop function public.record_review(uuid, smallint, timestamptz, jsonb, boolean, jsonb, int, text, text);

create function public.record_review(
  p_card_id uuid,
  p_rating smallint,
  p_reviewed_at timestamptz,
  p_schedule jsonb,
  p_correct boolean default null,
  p_response jsonb default null,
  p_duration_ms int default null,
  p_device_id text default null,
  p_time_zone text default null,
  p_client_id uuid default null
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
  -- Sent before: answer as if it were saved now, without changing anything.
  if p_client_id is not null and exists (
    select 1 from public.review_events
    where user_id = auth.uid() and client_id = p_client_id
  ) then
    return public.count_activity(p_reviewed_at, p_time_zone, 0, 0, 0, 0)
      || jsonb_build_object('bonus', 0, 'duplicate', true);
  end if;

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
    (card_id, item_id, rating, correct, response, duration_ms, reviewed_at, device_id, bonus_points, client_id)
  values
    (p_card_id, v_item_id, p_rating, p_correct, p_response, p_duration_ms, p_reviewed_at, p_device_id, v_bonus, p_client_id);

  update public.items set introduced_at = p_reviewed_at
  where id = v_item_id and introduced_at is null;
  get diagnostics v_new_items = row_count;

  return public.count_activity(
    p_reviewed_at, p_time_zone, 1, v_new_items, p_duration_ms, v_points + v_bonus)
    || jsonb_build_object('bonus', v_bonus);
end;
$$;

revoke execute on function public.record_review(uuid, smallint, timestamptz, jsonb, boolean, jsonb, int, text, text, uuid)
  from public, anon;
grant execute on function public.record_review(uuid, smallint, timestamptz, jsonb, boolean, jsonb, int, text, text, uuid)
  to authenticated;
