-- Row Level Security and function checks for challenges and their rewards.
-- Run: npx supabase db query --remote -f supabase/tests/rls_challenges.sql
-- Everything happens inside one transaction that is rolled back at the end,
-- so no test data remains. Any failed check aborts with "FAIL: ...".
-- Needs at least one real user in the project (user A).

begin;

-- Setup as admin: test user B (in UTC) with today's activity and half an
-- hour of focus time today, and a claim of existing user A.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

do $$
declare
  a uuid;
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
  project uuid;
  midnight constant timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
begin
  select id into a from auth.users where id <> b order by created_at limit 1;
  if a is null then
    raise exception 'FAIL: needs one existing user (user A)';
  end if;
  perform set_config('test.user_a', a::text, true);
  update public.profiles set timezone = 'UTC' where user_id = b;
  insert into public.daily_activity (user_id, local_date, time_zone, reviews, goal, points, goal_met_at)
  values (b, (now() at time zone 'UTC')::date, 'UTC', 25, 20, 120, now());
  insert into public.courses (user_id, goal, kind) values (b, 'Work', 'project') returning id into project;
  insert into public.focus_time (user_id, course_id, started_at, ended_at)
  values (b, project, midnight + interval '1 minute', midnight + interval '31 minutes');
  insert into public.challenge_claims (user_id, challenge, period_start, rubies)
  values (a, 'day_goal', current_date, 10)
  -- A may have claimed it for real today.
  on conflict do nothing;
end $$;

-- From here on act exactly like the app does for logged-in user B.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  n int;
  r record;
begin
  -- B sees only their own claims (none yet), not the one of A.
  select count(*) into n from public.challenge_claims;
  if n <> 0 then raise exception 'FAIL: B can see % claims of A', n; end if;

  -- Progress comes from B's own records.
  select * into r from public.challenges() where key = 'day_cards';
  if r.progress <> 25 or r.claimed then raise exception 'FAIL: day_cards progress %', r.progress; end if;
  select * into r from public.challenges() where key = 'day_goal';
  if r.progress <> 1 then raise exception 'FAIL: day_goal progress %', r.progress; end if;
  select * into r from public.challenges() where key = 'day_focus';
  if r.progress <> 30 then raise exception 'FAIL: day_focus progress %', r.progress; end if;
  select * into r from public.challenges() where key = 'week_rubies';
  if r.progress <> 120 then raise exception 'FAIL: week_rubies progress %', r.progress; end if;
  select * into r from public.challenges() where key = 'week_goals';
  if r.period_start <> (now() at time zone 'UTC')::date - (extract(isodow from now() at time zone 'UTC')::int - 1) then
    raise exception 'FAIL: the week does not start on Monday';
  end if;

  -- A reached challenge can be claimed once.
  if public.claim_challenge('day_cards') <> 5 then raise exception 'FAIL: day_cards gave the wrong reward'; end if;
  if not (select claimed from public.challenges() where key = 'day_cards') then
    raise exception 'FAIL: day_cards not shown as claimed';
  end if;
  begin
    perform public.claim_challenge('day_cards');
    raise exception 'FAIL: day_cards claimed twice';
  exception when unique_violation then null;
  end;

  -- One that is not reached cannot (5 days with the goal needed, B has 1).
  begin
    perform public.claim_challenge('week_goals');
    raise exception 'FAIL: week_goals claimed before it was reached';
  exception when check_violation then null;
  end;
  begin
    perform public.claim_challenge('no_such_challenge');
    raise exception 'FAIL: an unknown challenge was claimed';
  exception when no_data_found then null;
  end;

  -- Hand-made rows are refused: a bigger reward, an unreached challenge,
  -- another period, or a row in the name of A.
  begin
    insert into public.challenge_claims (challenge, period_start, rubies)
    values ('day_goal', (now() at time zone 'UTC')::date, 1000);
    raise exception 'FAIL: B gave themselves 1000 rubies';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_claims (challenge, period_start, rubies)
    values ('week_goals', (select period_start from public.challenges() where key = 'week_goals'), 40);
    raise exception 'FAIL: B inserted an unreached challenge';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_claims (challenge, period_start, rubies)
    values ('day_goal', (now() at time zone 'UTC')::date - 3, 10);
    raise exception 'FAIL: B claimed a challenge of an earlier day';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.challenge_claims (user_id, challenge, period_start, rubies)
    values (current_setting('test.user_a')::uuid, 'day_cards', (now() at time zone 'UTC')::date, 5);
    raise exception 'FAIL: B created a claim in the name of A';
  exception when insufficient_privilege then null;
  end;

  -- A correct row may be inserted directly too (same check as the function).
  insert into public.challenge_claims (challenge, period_start, rubies)
  values ('day_goal', (now() at time zone 'UTC')::date, 10);

  -- Claims are append-only.
  begin
    update public.challenge_claims set rubies = 1000;
    raise exception 'FAIL: B changed a claim';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.challenge_claims;
    raise exception 'FAIL: B deleted a claim';
  exception when insufficient_privilege then null;
  end;

  select count(*) into n from public.challenge_claims;
  if n <> 2 then raise exception 'FAIL: B has % claims instead of 2', n; end if;
end $$;

-- Logged-out visitors (anon role) see nothing and cannot call the functions.
reset role;
set local role anon;
do $$
declare
  n int;
begin
  begin
    select count(*) into n from public.challenge_claims;
    if n <> 0 then raise exception 'FAIL: anon can see % claims', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.challenges();
    raise exception 'FAIL: anon can call challenges';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.claim_challenge('day_goal');
    raise exception 'FAIL: anon can call claim_challenge';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'all challenge checks passed' as result;

rollback;
