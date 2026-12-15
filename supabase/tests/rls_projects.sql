-- Row Level Security checks for project roadmaps: milestones, activities and
-- focus time booked on an activity; the areas chart (area_stats).
-- Run: npx supabase db query --remote -f supabase/tests/rls_projects.sql
-- Everything happens inside one transaction that is rolled back at the end,
-- so no test data remains. Any failed check aborts with "FAIL: ...".
-- Needs at least one real user in the project (user A).

begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

-- Setup as admin: a project of user A with a milestone, an activity and
-- focus time on it.
do $$
declare
  a uuid;
  c uuid;
  m uuid;
  act uuid;
begin
  select id into a from auth.users
  where id <> '00000000-0000-4000-8000-00000000000b'
  order by created_at limit 1;
  if a is null then
    raise exception 'FAIL: needs one existing user (user A)';
  end if;
  insert into public.courses (user_id, goal, title, kind, area)
  values (a, '', 'RLS test project of A', 'project', 'health') returning id into c;
  insert into public.milestones (user_id, course_id, position, title, reached_at)
  values (a, c, 0, 'Milestone of A', now()) returning id into m;
  insert into public.activities (user_id, course_id, milestone_id, position, title)
  values (a, c, m, 0, 'Activity of A') returning id into act;
  insert into public.focus_time (user_id, course_id, activity_id, started_at, ended_at)
  values (a, c, act, now() - interval '10 minutes', now());
  perform set_config('test.course_a', c::text, true);
  perform set_config('test.milestone_a', m::text, true);
  perform set_config('test.activity_a', act::text, true);
end $$;

-- From here on act exactly like the app does for logged-in user B.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
  ca constant uuid := current_setting('test.course_a')::uuid;
  ma constant uuid := current_setting('test.milestone_a')::uuid;
  aa constant uuid := current_setting('test.activity_a')::uuid;
  c uuid;
  m uuid;
  act uuid;
  n int;
begin
  if auth.uid() is distinct from b then
    raise exception 'FAIL: not acting as user B';
  end if;

  -- B sees nothing of A.
  select count(*) into n from public.milestones;
  if n <> 0 then raise exception 'FAIL: B can see the milestone of A'; end if;
  select count(*) into n from public.activities;
  if n <> 0 then raise exception 'FAIL: B can see the activity of A'; end if;

  -- The total-time banner shows B nothing of A's time.
  select timer_ms into n from public.course_time(ca);
  if n <> 0 then raise exception 'FAIL: B can see the time of A'; end if;

  -- The areas chart shows B nothing of A's time or milestones.
  select count(*) into n from public.area_stats(now() - interval '30 days');
  if n <> 0 then raise exception 'FAIL: B can see the areas of A'; end if;

  -- B's choice of areas must be 5 different areas from the list.
  begin
    update public.profiles set areas = array['health', 'health', 'finance', 'career', 'growth']
    where user_id = b;
    raise exception 'FAIL: B saved the same area twice';
  exception when check_violation then null;
  end;
  update public.profiles set areas = array['health', 'fitness', 'finance', 'career', 'growth']
  where user_id = b;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: B could not save 5 areas'; end if;

  -- B cannot change or delete A's rows (no error, nothing happens).
  update public.milestones set title = 'taken' where id = ma;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B changed the milestone of A'; end if;
  update public.activities set done_at = now() where id = aa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B changed the activity of A'; end if;
  delete from public.activities where id = aa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B deleted the activity of A'; end if;

  -- B cannot add to A's project, nor book time on A's activity.
  begin
    insert into public.milestones (course_id, position, title) values (ca, 1, 'x');
    raise exception 'FAIL: B added a milestone to the project of A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;
  begin
    insert into public.activities (course_id, position, title) values (ca, 1, 'x');
    raise exception 'FAIL: B added an activity to the project of A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;

  -- B's own project works end to end.
  insert into public.courses (goal, title, kind) values ('Finish the thesis', 'Thesis', 'project')
  returning id into c;
  insert into public.milestones (course_id, position, title) values (c, 0, 'Outline')
  returning id into m;
  insert into public.activities (course_id, milestone_id, position, title, estimate_minutes)
  values (c, m, 0, 'Write the outline', 60) returning id into act;
  begin
    insert into public.focus_time (course_id, activity_id, started_at, ended_at)
    values (c, aa, now() - interval '5 minutes', now());
    raise exception 'FAIL: B booked time on the activity of A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;
  insert into public.focus_time (course_id, activity_id, started_at, ended_at)
  values (c, act, now() - interval '5 minutes', now());

  -- Time can be booked on B's own milestone, not on A's, and not on a
  -- milestone and an activity at once.
  insert into public.focus_time (course_id, milestone_id, started_at, ended_at)
  values (c, m, now() - interval '5 minutes', now());
  begin
    insert into public.focus_time (course_id, milestone_id, started_at, ended_at)
    values (c, ma, now() - interval '5 minutes', now());
    raise exception 'FAIL: B booked time on the milestone of A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;
  begin
    insert into public.focus_time (course_id, milestone_id, activity_id, started_at, ended_at)
    values (c, m, act, now() - interval '5 minutes', now());
    raise exception 'FAIL: time was booked on a milestone and an activity';
  exception when check_violation then null;
  end;

  -- An activity is in a milestone or a stage, never both.
  begin
    insert into public.activities (course_id, milestone_id, stage, position, title)
    values (c, m, 0, 1, 'both');
    raise exception 'FAIL: an activity was put in a milestone and a stage';
  exception when check_violation then null;
  end;

  -- Deleting the activity keeps its time, without the activity.
  delete from public.activities where id = act;
  select count(*) into n from public.focus_time
  where course_id = c and activity_id is null and milestone_id is null;
  if n <> 1 then raise exception 'FAIL: deleting an activity lost its time'; end if;

  -- B still cannot change focus time.
  begin
    update public.focus_time set ended_at = now() where course_id = c;
    raise exception 'FAIL: B changed focus time';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- Back as admin: A's rows are untouched.
do $$
declare
  n int;
begin
  select count(*) into n from public.activities
  where id = current_setting('test.activity_a')::uuid and done_at is null;
  if n <> 1 then raise exception 'FAIL: the activity of A was changed'; end if;
  -- course_time adds up A's 10 minutes.
  select timer_ms into n from public.course_time(current_setting('test.course_a')::uuid);
  if n <> 600000 then raise exception 'FAIL: course_time gave % instead of 600000', n; end if;
  raise notice 'all project roadmap checks passed';
end $$;

select 'all project roadmap checks passed' as result;

rollback;
