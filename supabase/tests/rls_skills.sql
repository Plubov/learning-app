-- Row Level Security and function checks for the areas of a course.
-- Run: npx supabase db query --remote -f supabase/tests/rls_skills.sql
-- Runs in one transaction that is rolled back; a failed check aborts with
-- "FAIL: ...". Needs at least one real user in the project (user A).

begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

do $$
declare
  a uuid;
  c uuid;
  k uuid;
begin
  select id into a from auth.users
  where id <> '00000000-0000-4000-8000-00000000000b' order by created_at limit 1;
  if a is null then raise exception 'FAIL: needs one existing user (user A)'; end if;
  insert into public.courses (user_id, goal) values (a, 'RLS test course of A') returning id into c;
  insert into public.course_skills (user_id, course_id, position, name)
  values (a, c, 1, 'Area of A') returning id into k;
  perform set_config('test.course_a', c::text, true);
  perform set_config('test.skill_a', k::text, true);
end $$;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  course_a constant uuid := current_setting('test.course_a')::uuid;
  skill_a constant uuid := current_setting('test.skill_a')::uuid;
  d uuid;
  c uuid;
  i uuid;
  k uuid;
  n int;
begin
  -- B neither sees nor changes A's areas.
  select count(*) into n from public.course_skills;
  if n <> 0 then raise exception 'FAIL: B can see % areas of A', n; end if;
  update public.course_skills set name = 'x' where id = skill_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B changed an area of A'; end if;
  delete from public.course_skills where id = skill_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B deleted an area of A'; end if;
  begin
    insert into public.course_skills (course_id, position, name) values (course_a, 2, 'x');
    raise exception 'FAIL: B added an area to a course of A';
  exception when foreign_key_violation then null;
  end;
  begin
    perform public.save_course_skills(course_a, '[{"name":"a"},{"name":"b"},{"name":"c"}]');
    raise exception 'FAIL: B saved areas for a course of A';
  exception when no_data_found then null;
  end;

  -- B's own course.
  insert into public.decks (name) values ('B') returning id into d;
  insert into public.courses (goal, deck_id) values ('B', d) returning id into c;
  insert into public.items (deck_id, kind, term, meaning) values (d, 'vocab', 'w', 'm') returning id into i;
  perform public.save_course_skills(c, '[{"name":"Vocabulary"},{"name":"Past tense"},{"name":"Particles"}]');
  select count(*) into n from public.course_skills where course_id = c;
  if n <> 3 then raise exception 'FAIL: % areas saved instead of 3', n; end if;

  -- An item can only point at an area of its own user.
  begin
    update public.items set skill_id = skill_a where id = i;
    raise exception 'FAIL: an item of B points at an area of A';
  exception when foreign_key_violation then null;
  end;

  -- The same list in another order keeps the sorting.
  select id into k from public.course_skills where course_id = c and name = 'Vocabulary';
  update public.items set skill_id = k where id = i;
  perform public.save_course_skills(c,
    (select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by position desc)
     from public.course_skills where course_id = c));
  if (select skill_id from public.items where id = i) is distinct from k then
    raise exception 'FAIL: reordering cleared the sorting';
  end if;
  if (select position from public.course_skills where id = k) <> 3 then
    raise exception 'FAIL: the new order was not saved';
  end if;

  -- A renamed area clears it, and keeps the area's id.
  perform public.save_course_skills(c,
    (select jsonb_agg(jsonb_build_object('id', id, 'name', case when id = k then 'Words' else name end))
     from public.course_skills where course_id = c));
  if (select skill_id from public.items where id = i) is not null then
    raise exception 'FAIL: renaming kept the old sorting';
  end if;
  if (select name from public.course_skills where id = k) <> 'Words' then
    raise exception 'FAIL: the area was not renamed';
  end if;

  -- Removing an area keeps its items.
  update public.items set skill_id = k where id = i;
  delete from public.course_skills where id = k;
  if not exists (select 1 from public.items where id = i and skill_id is null) then
    raise exception 'FAIL: removing an area did not leave its item unsorted';
  end if;

  -- Too few areas, or the same name twice.
  begin
    perform public.save_course_skills(c, '[{"name":"a"},{"name":"b"}]');
    raise exception 'FAIL: 2 areas accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.save_course_skills(c, '[{"name":"a"},{"name":"A "},{"name":"c"}]');
    raise exception 'FAIL: the same name accepted twice';
  exception when check_violation then null;
  end;
end $$;

reset role;
set local role anon;
do $$
declare
  n int;
begin
  begin
    select count(*) into n from public.course_skills;
    if n <> 0 then raise exception 'FAIL: anon can see % areas', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_course_skills(gen_random_uuid(), '[]');
    raise exception 'FAIL: anon can call save_course_skills';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'all course area checks passed' as result;

rollback;
