-- Row Level Security checks for word translations (sentence_glosses).
-- Run: npx supabase db query --remote -f supabase/tests/rls_glosses.sql
-- Everything happens inside one transaction that is rolled back at the end,
-- so no test data remains. Any failed check aborts with "FAIL: ...".
-- Needs at least one real user in the project (user A).

begin;

-- Setup as admin (like the Edge Function): test user B, and one row each for A and B.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid',
        'authenticated', 'authenticated');

do $$
declare
  a uuid;
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
begin
  select id into a from auth.users where id <> b order by created_at limit 1;
  if a is null then
    raise exception 'FAIL: needs one existing user (user A)';
  end if;
  perform set_config('test.user_a', a::text, true);
  insert into public.sentence_glosses (user_id, lang, sentence, words)
  values (a, 'de', '테스트 문장 A', '[{"word": "테스트", "gloss": "Test"}]'),
         (b, 'de', '테스트 문장 B', '[{"word": "테스트", "gloss": "Test"}]');
end $$;

-- From here on act exactly like the app does for logged-in user B.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  n int;
begin
  -- B sees only their own row.
  select count(*) into n from public.sentence_glosses;
  if n <> 1 then raise exception 'FAIL: B sees % rows instead of 1', n; end if;

  -- B cannot write translations themselves (only the Edge Function does,
  -- after checking the AI's answer), neither for themselves nor for A.
  begin
    insert into public.sentence_glosses (lang, sentence, words) values ('de', '가짜', '[]');
    raise exception 'FAIL: B inserted a translation';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.sentence_glosses (user_id, lang, sentence, words)
    values (current_setting('test.user_a')::uuid, 'de', '가짜', '[]');
    raise exception 'FAIL: B inserted a translation for A';
  exception when insufficient_privilege then null;
  end;
  update public.sentence_glosses set words = '[]';
  if exists (select 1 from public.sentence_glosses where words = '[]') then
    raise exception 'FAIL: B changed a translation';
  end if;

  -- Deleting reaches only B's own row.
  delete from public.sentence_glosses;
end $$;

reset role;
do $$
begin
  if not exists (select 1 from public.sentence_glosses where user_id = current_setting('test.user_a')::uuid
                 and sentence = '테스트 문장 A') then
    raise exception 'FAIL: B deleted the row of A';
  end if;
  if exists (select 1 from public.sentence_glosses where sentence = '테스트 문장 B') then
    raise exception 'FAIL: B could not delete their own row';
  end if;
end $$;

-- Logged-out visitors (anon role) see nothing.
set local role anon;
do $$
declare
  n int;
begin
  begin
    select count(*) into n from public.sentence_glosses;
    if n <> 0 then raise exception 'FAIL: anon can see % rows', n; end if;
  exception when insufficient_privilege then null;
  end;
end $$;

select 'all gloss checks passed' as result;

rollback;
