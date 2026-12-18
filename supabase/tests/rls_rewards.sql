-- Row Level Security and function checks for lucky answers, streak freezes
-- and achievements.
-- Run: npx supabase db query --remote -f supabase/tests/rls_rewards.sql
-- Everything happens inside one transaction that is rolled back at the end,
-- so no test data remains. Any failed check aborts with "FAIL: ...".
-- Needs at least one real user in the project (user A).

begin;

-- Setup as admin: test user B (in UTC) with the goal met today and on the
-- two days before yesterday, but not yesterday; and a freeze and an
-- achievement of existing user A.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

do $$
declare
  a uuid;
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
  today constant date := (now() at time zone 'UTC')::date;
begin
  select id into a from auth.users where id <> b order by created_at limit 1;
  if a is null then
    raise exception 'FAIL: needs one existing user (user A)';
  end if;
  perform set_config('test.user_a', a::text, true);
  update public.profiles set timezone = 'UTC' where user_id = b;
  insert into public.daily_activity (user_id, local_date, time_zone, reviews, goal, points, goal_met_at)
  values (b, today, 'UTC', 25, 20, 120, now()),
         (b, today - 1, 'UTC', 2, 20, 10, null),
         (b, today - 2, 'UTC', 25, 20, 120, now() - interval '2 days'),
         (b, today - 3, 'UTC', 25, 20, 120, now() - interval '3 days');
  insert into public.streak_freezes (user_id, local_date) values (a, today - 400)
  on conflict do nothing;
  insert into public.achievements (user_id, achievement, rubies) values (a, 'lessons_1', 10)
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
  lucky int := 0;
  v int;
  today constant date := (now() at time zone 'UTC')::date;
begin
  -- Lucky answers: nothing for a wrong answer; otherwise 0 or the same again.
  if public.lucky_bonus(0) <> 0 then raise exception 'FAIL: a wrong answer got a bonus'; end if;
  for i in 1..400 loop
    v := public.lucky_bonus(10);
    if v not in (0, 10) then raise exception 'FAIL: lucky_bonus gave %', v; end if;
    if v = 10 then lucky := lucky + 1; end if;
  end loop;
  if lucky = 0 or lucky > 150 then raise exception 'FAIL: % lucky answers out of 400', lucky; end if;

  -- B sees only their own freezes and achievements (none yet).
  select count(*) into n from public.streak_freezes;
  if n <> 0 then raise exception 'FAIL: B can see % freezes of A', n; end if;
  select count(*) into n from public.achievements;
  if n <> 0 then raise exception 'FAIL: B can see % achievements of A', n; end if;

  -- Before the freeze the longest streak is 2 (the two days before yesterday).
  if public.achievement_measure('streak') <> 2 then
    raise exception 'FAIL: streak before the freeze is %', public.achievement_measure('streak');
  end if;

  -- A freeze covers the missed day yesterday, but not today, not a day with
  -- the goal met, not the same day twice, and not in the name of A.
  insert into public.streak_freezes (local_date) values (today - 1);
  begin
    insert into public.streak_freezes (local_date) values (today);
    raise exception 'FAIL: B froze today';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.streak_freezes (local_date) values (today - 2);
    raise exception 'FAIL: B froze a day with the goal met';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.streak_freezes (local_date) values (today - 1);
    raise exception 'FAIL: B froze the same day twice';
  exception when unique_violation then null;
  end;
  begin
    insert into public.streak_freezes (user_id, local_date)
    values (current_setting('test.user_a')::uuid, today - 50);
    raise exception 'FAIL: B created a freeze in the name of A';
  exception when insufficient_privilege then null;
  end;

  -- With the freeze the four days are one streak.
  if public.achievement_measure('streak') <> 4 then
    raise exception 'FAIL: streak with the freeze is %', public.achievement_measure('streak');
  end if;

  -- Achievements: progress from B's own records; reached ones unlock once.
  select * into r from public.achievement_list() where key = 'streak_3';
  if r.progress <> 4 or r.unlocked_at is not null then
    raise exception 'FAIL: streak_3 progress % unlocked %', r.progress, r.unlocked_at;
  end if;
  select count(*) into n from public.unlock_achievements() u where u.key = 'streak_3' and u.rubies = 10;
  if n <> 1 then raise exception 'FAIL: streak_3 was not unlocked'; end if;
  select count(*) into n from public.unlock_achievements();
  if n <> 0 then raise exception 'FAIL: % achievements unlocked twice', n; end if;
  if (select unlocked_at from public.achievement_list() where key = 'streak_3') is null then
    raise exception 'FAIL: streak_3 not shown as unlocked';
  end if;

  -- Hand-made rows are refused: not reached, a bigger reward, unknown, or
  -- in the name of A.
  begin
    insert into public.achievements (achievement, rubies) values ('streak_7', 25);
    raise exception 'FAIL: B unlocked streak_7 before reaching it';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.achievements (achievement, rubies) values ('streak_3_again', 10);
    raise exception 'FAIL: B unlocked an unknown achievement';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.achievements (achievement, rubies) values ('words_10', 1000);
    raise exception 'FAIL: B gave themselves 1000 rubies';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.achievements (user_id, achievement, rubies)
    values (current_setting('test.user_a')::uuid, 'streak_3', 10);
    raise exception 'FAIL: B created an achievement in the name of A';
  exception when insufficient_privilege then null;
  end;

  -- Both tables are append-only.
  begin
    update public.achievements set rubies = 1000;
    raise exception 'FAIL: B changed an achievement';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.achievements;
    raise exception 'FAIL: B deleted an achievement';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.streak_freezes set local_date = today - 9;
    raise exception 'FAIL: B changed a freeze';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.streak_freezes;
    raise exception 'FAIL: B deleted a freeze';
  exception when insufficient_privilege then null;
  end;

  -- The weekly streak settings are checked.
  begin
    update public.profiles set weekly_days = 9;
    raise exception 'FAIL: weekly_days 9 accepted';
  exception when check_violation then null;
  end;
  update public.profiles set streak_mode = 'weekly', weekly_days = 4;
end $$;

-- Logged-out visitors (anon role) see nothing and cannot call the functions.
reset role;
set local role anon;
do $$
declare
  n int;
begin
  begin
    select count(*) into n from public.streak_freezes;
    if n <> 0 then raise exception 'FAIL: anon can see % freezes', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.achievements;
    if n <> 0 then raise exception 'FAIL: anon can see % achievements', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.unlock_achievements();
    raise exception 'FAIL: anon can call unlock_achievements';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.lucky_bonus(10);
    raise exception 'FAIL: anon can call lucky_bonus';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'all reward checks passed' as result;

rollback;
