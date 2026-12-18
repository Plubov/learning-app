-- Row Level Security checks for the M1 tables.
-- Run: npx supabase db query --remote -f supabase/tests/rls_m1.sql
-- Everything happens inside one transaction that is rolled back at the end,
-- so no test data remains. Any failed check aborts with "FAIL: ...".
-- Needs at least one real user in the project (user A).

begin;

-- Lucky answers (random extra rubies) off, so the points are always the same.
select set_config('app.lucky', 'off', true);

-- Setup as admin: test user B, plus a deck owned by existing user A.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

do $$
declare
  a uuid;
  d uuid;
  i uuid;
  c uuid;
begin
  select id into a from auth.users
  where id <> '00000000-0000-4000-8000-00000000000b'
  order by created_at limit 1;
  if a is null then
    raise exception 'FAIL: needs one existing user (user A)';
  end if;
  insert into public.decks (user_id, name) values (a, 'RLS test deck of A') returning id into d;
  perform set_config('test.user_a', a::text, true);
  perform set_config('test.deck_a', d::text, true);
  insert into public.items (user_id, deck_id, kind, term, meaning)
  values (a, d, 'vocab', 'rls-test', 'x') returning id into i;
  select id into c from public.cards where item_id = i limit 1;
  perform set_config('test.card_a', c::text, true);
  insert into public.sources (user_id, kind, title, text)
  values (a, 'import', 'RLS test source of A', 'x') returning id into i;
  perform set_config('test.source_a', i::text, true);

  if not exists (select 1 from public.profiles
                 where user_id = '00000000-0000-4000-8000-00000000000b') then
    raise exception 'FAIL: profile was not created on sign-up';
  end if;
end $$;

-- From here on act exactly like the app does for logged-in user B.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
  d uuid;
  owner uuid;
  i uuid;
  c uuid;
  n int;
  r jsonb;
begin
  if auth.uid() is distinct from b then
    raise exception 'FAIL: not acting as user B';
  end if;

  -- B sees only own rows.
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'FAIL: B sees % profiles, expected 1', n; end if;
  select count(*) into n from public.decks;
  if n <> 0 then raise exception 'FAIL: B can see the deck of A'; end if;

  -- user_id is filled in automatically.
  insert into public.decks (name, target_lang) values ('Korean', 'ko')
  returning id, user_id into d, owner;
  if owner <> b then raise exception 'FAIL: deck user_id not set to B'; end if;

  -- B cannot create rows in the name of A.
  begin
    insert into public.decks (user_id, name) values (current_setting('test.user_a')::uuid, 'x');
    raise exception 'FAIL: B created a deck owned by A';
  exception when insufficient_privilege then null;
  end;

  -- B cannot attach an item to the deck of A.
  begin
    insert into public.items (deck_id, kind, term, meaning)
    values (current_setting('test.deck_a')::uuid, 'vocab', '사과', 'apple');
    raise exception 'FAIL: B added an item to the deck of A';
  exception when foreign_key_violation then null;
  end;

  -- Non-NFC Hangul is rejected; NFC is accepted.
  begin
    insert into public.items (deck_id, kind, term, meaning)
    values (d, 'vocab', normalize('사과', nfd), 'apple');
    raise exception 'FAIL: non-NFC term was accepted';
  exception when check_violation then null;
  end;
  insert into public.items (deck_id, kind, term, meaning)
  values (d, 'vocab', '사과', 'apple') returning id into i;

  -- The items trigger creates the cards (as B, through RLS): recognition,
  -- production and, for vocab, listening.
  select count(*) into n from public.cards where item_id = i;
  if n <> 3 then raise exception 'FAIL: expected 3 cards for new vocab item, found %', n; end if;
  if not exists (select 1 from public.cards where item_id = i and card_type = 'listening') then
    raise exception 'FAIL: new vocab item has no listening card';
  end if;
  select id into c from public.cards where item_id = i and card_type = 'recognition';

  -- record_review updates the card, appends the event, marks the item introduced
  -- and counts the review for today's goal (set to 1, so it is reached at once).
  if (select daily_goal from public.profiles) <> 20 then
    raise exception 'FAIL: new profile does not have the default goal of 20';
  end if;
  update public.profiles set daily_goal = 1;
  r := public.record_review(
    p_card_id => c,
    p_rating => 3::smallint,
    p_reviewed_at => now(),
    p_schedule => '{"due_at": "2030-01-02T00:00:00Z", "last_review_at": "2030-01-01T00:00:00Z",
      "stability": 1.5, "stability_fast": 1.2, "difficulty": 5, "scheduled_days": 1,
      "learning_step": 0, "state": 2, "schedule_status": "review", "reps": 1, "lapses": 0}'::jsonb,
    p_correct => true,
    p_response => '{"type": "text", "value": "apple"}'::jsonb,
    p_time_zone => 'Not/A_Zone' -- unknown: falls back to the profile's, review still saved
  );
  -- A recognition card rated "good" earns 5 points.
  if r <> '{"reviews_today": 1, "goal": 1, "goal_reached": true,
            "points": 5, "points_today": 5, "points_goal": 100, "bonus": 0}'::jsonb then
    raise exception 'FAIL: record_review returned %', r;
  end if;
  -- B sees exactly one day of activity (not the days of A).
  select count(*) into n from public.daily_activity
  where reviews = 1 and new_items = 1 and points = 5 and goal_met_at is not null;
  if n <> 1 or (select count(*) from public.daily_activity) <> 1 then
    raise exception 'FAIL: daily_activity of B is wrong or includes other users';
  end if;
  if not exists (select 1 from public.cards
                 where id = c and state = 2 and reps = 1 and due_at = '2030-01-02T00:00:00Z') then
    raise exception 'FAIL: record_review did not update the card';
  end if;
  select count(*) into n from public.review_events where card_id = c and item_id = i;
  if n <> 1 then raise exception 'FAIL: record_review wrote % events, expected 1', n; end if;
  if exists (select 1 from public.items where id = i and introduced_at is null) then
    raise exception 'FAIL: record_review did not mark the item introduced';
  end if;

  -- Flashcard points: listening is self-graded (5), a typed listening review
  -- from before 2026-11-27 keeps 10, recognition is 5 even with an answer.
  if public.event_points('listening', null, 3::smallint, null) <> 5
     or public.event_points('listening', null, 3::smallint, false) <> 10
     or public.event_points('recognition', null, 3::smallint, true) <> 5
     or public.event_points('production', null, 3::smallint, true) <> 10
     or public.event_points('production', null, 1::smallint, true) <> 0 then
    raise exception 'FAIL: event_points gives wrong flashcard points';
  end if;
  -- Exercise points, including the gap and conversation exercises.
  if public.event_points(null, 'cloze', null, true) <> 10
     or public.event_points(null, 'talk', null, true) <> 10
     or public.event_points(null, 'build', null, true) <> 15
     or public.event_points(null, 'cloze', null, false) <> 0 then
    raise exception 'FAIL: event_points gives wrong exercise points';
  end if;

  -- B cannot review the card of A.
  begin
    perform public.record_review(
      p_card_id => current_setting('test.card_a')::uuid,
      p_rating => 3::smallint,
      p_reviewed_at => now(),
      p_schedule => '{"due_at": "2030-01-02T00:00:00Z", "stability": 1, "stability_fast": 1,
        "difficulty": 5, "scheduled_days": 1, "learning_step": 0, "state": 2,
        "schedule_status": "review", "reps": 1, "lapses": 0}'::jsonb
    );
    raise exception 'FAIL: B reviewed the card of A';
  exception when no_data_found then null;
  end;

  -- review_events: insert works, response needs a type, no update or delete.
  insert into public.review_events (card_id, item_id, rating, response, reviewed_at)
  values (c, i, 3, '{"type": "text", "value": "apple"}', now());

  begin
    insert into public.review_events (card_id, item_id, rating, response, reviewed_at)
    values (c, i, 3, '"apple"', now());
    raise exception 'FAIL: response without type was accepted';
  exception when check_violation then null;
  end;

  begin
    update public.review_events set rating = 1;
    raise exception 'FAIL: review_events could be updated';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.review_events;
    raise exception 'FAIL: review_events could be deleted';
  exception when insufficient_privilege then null;
  end;

  -- sources: B sees only own sources and cannot link an item to A's source.
  select count(*) into n from public.sources;
  if n <> 0 then raise exception 'FAIL: B can see the source of A'; end if;
  begin
    insert into public.items (deck_id, kind, term, meaning, source_id)
    values (d, 'vocab', '배', 'pear', current_setting('test.source_a')::uuid);
    raise exception 'FAIL: B linked an item to the source of A';
  exception when foreign_key_violation then null;
  end;

  -- import_items: adds new terms, leaves the learned 사과 alone, keeps the file text.
  n := (public.import_items(d, 'test.md', '- apple↔사과', '[{"term": "사과", "meaning": "apple"},
    {"term": "물", "meaning": "water"}, {"term": "차", "meaning": "car; tea"}]'::jsonb) ->> 'added')::int;
  if n <> 2 then raise exception 'FAIL: import_items added % items, expected 2', n; end if;
  if not exists (select 1 from public.items i join public.sources s on s.id = i.source_id
                 where i.term = '물' and s.title = 'test.md' and s.text = '- apple↔사과') then
    raise exception 'FAIL: imported item is not linked to its source';
  end if;
  select count(*) into n from public.cards c join public.items i on i.id = c.item_id
  where i.term = '물';
  if n <> 3 then raise exception 'FAIL: imported item has % cards, expected 3', n; end if;

  -- Grammar items get no listening card.
  insert into public.items (deck_id, kind, term, meaning)
  values (d, 'grammar', '은/는', 'topic particle') returning id into i;
  select count(*) into n from public.cards where item_id = i;
  if n <> 2 then raise exception 'FAIL: grammar item has % cards, expected 2', n; end if;
  if (select new_position from public.items where term = '물' and deck_id = d)
     >= (select new_position from public.items where term = '차' and deck_id = d) then
    raise exception 'FAIL: imported items do not get positions in the given order';
  end if;

  -- Importing the same file again in a new order re-queues the words not yet
  -- learned, adds nothing and reuses the source.
  if public.import_items(d, 'test.md', '- apple↔사과', '[{"term": "차", "meaning": "x"},
       {"term": "물", "meaning": "x"}, {"term": "사과", "meaning": "x"}]'::jsonb)
     <> '{"added": 0, "requeued": 2}'::jsonb then
    raise exception 'FAIL: second import did not re-queue exactly 2 words';
  end if;
  if (select new_position from public.items where term = '차' and deck_id = d)
     >= (select new_position from public.items where term = '물' and deck_id = d) then
    raise exception 'FAIL: re-queued words are not in the new order';
  end if;
  if exists (select 1 from public.items where deck_id = d and meaning = 'x') then
    raise exception 'FAIL: a second import changed meanings';
  end if;
  select count(*) into n from public.sources where title = 'test.md';
  if n <> 1 then raise exception 'FAIL: same file stored % times, expected once', n; end if;

  -- import_items into the deck of A fails completely (no source left behind).
  begin
    perform public.import_items(current_setting('test.deck_a')::uuid, 'evil.md', 'x',
      '[{"term": "배", "meaning": "pear"}]'::jsonb);
    raise exception 'FAIL: B imported into the deck of A';
  exception when foreign_key_violation then null;
  end;
  if exists (select 1 from public.sources where title = 'evil.md') then
    raise exception 'FAIL: failed import left a source behind';
  end if;

  -- review_stats counts only B's rows: 2 reviews of 사과 today (above),
  -- 사과 learning (its production card is still new); 물, 차 and the grammar
  -- item 은/는 not started.
  declare
    s jsonb := public.review_stats('Europe/Berlin', array['recognition', 'production'], 14);
  begin
    if s -> 'today' <> '{"reviews": 2, "again": 0, "duration_ms": 0, "new_items": 1}'::jsonb then
      raise exception 'FAIL: review_stats today = %', s -> 'today';
    end if;
    if s -> 'items' <> '{"not_started": 3, "learning": 1, "known": 0}'::jsonb then
      raise exception 'FAIL: review_stats items = %', s -> 'items';
    end if;
    if jsonb_array_length(s -> 'days') <> 14
       or (s -> 'days' -> 13 ->> 'reviews')::int <> 2
       or (s -> 'days' -> 13 ->> 'date')::date <> (now() at time zone 'Europe/Berlin')::date then
      raise exception 'FAIL: review_stats days = %', s -> 'days';
    end if;
    if s -> 'due' <> '{"tomorrow": 0, "next_7_days": 0}'::jsonb then
      raise exception 'FAIL: review_stats due = %', s -> 'due';
    end if;
  end;
end $$;

-- Logged-out visitors (anon role) see nothing.
reset role;
set local role anon;
do $$
declare
  n int;
begin
  select count(*) into n from public.decks;
  if n <> 0 then raise exception 'FAIL: anon can see % decks', n; end if;
  select count(*) into n from public.profiles;
  if n <> 0 then raise exception 'FAIL: anon can see % profiles', n; end if;
  select count(*) into n from public.sources;
  if n <> 0 then raise exception 'FAIL: anon can see % sources', n; end if;
  select count(*) into n from public.daily_activity;
  if n <> 0 then raise exception 'FAIL: anon can see % days of activity', n; end if;
  begin
    perform public.review_stats('UTC', array['recognition'], 1);
    raise exception 'FAIL: anon can call review_stats';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'all RLS checks passed' as result;

rollback;
