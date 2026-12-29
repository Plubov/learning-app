-------------------------------------------------------------------------------
-- course_skills: the areas of a course (Vocabulary, Particles, Past tense),
-- the axes of its spider chart. AI suggests them, the learner edits them.
-- Every item of the course's deck belongs to at most one of them
-- (items.skill_id, chosen by AI); null = not sorted in yet.
-------------------------------------------------------------------------------
create table public.course_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  position int not null,
  name text not null
    check (length(trim(name)) > 0 and length(name) <= 40 and name is nfc normalized),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create index course_skills_course_id_idx on public.course_skills (course_id, position);
create index course_skills_user_id_idx on public.course_skills (user_id);

alter table public.course_skills enable row level security;

create policy "course_skills: owner can read" on public.course_skills
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "course_skills: owner can insert" on public.course_skills
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "course_skills: owner can update" on public.course_skills
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "course_skills: owner can delete" on public.course_skills
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger course_skills_set_updated_at before update on public.course_skills
  for each row execute function public.set_updated_at();

-- Removing an area leaves its items unsorted; they are sorted in again.
alter table public.items add column skill_id uuid;
alter table public.items
  add constraint items_skill_fkey foreign key (skill_id, user_id)
  references public.course_skills (id, user_id) on delete set null (skill_id);
create index items_skill_id_idx on public.items (skill_id);

-------------------------------------------------------------------------------
-- save_course_skills: replaces a course's areas with the edited list, in one
-- transaction. p_skills: [{"id": uuid or null, "name": text}], 3 to 8, in
-- order. Areas not in the list are removed. When an area is new or renamed,
-- all items of the course are sorted in again (a new "Past tense" may take
-- items from "Grammar"), so their area is cleared.
-- Runs as the caller: row level security applies.
-------------------------------------------------------------------------------
create function public.save_course_skills(p_course_id uuid, p_skills jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_deck_id uuid;
  v_changed boolean;
begin
  select deck_id into v_deck_id from public.courses where id = p_course_id for update;
  if not found then
    raise exception 'course not found' using errcode = 'no_data_found';
  end if;
  if jsonb_typeof(p_skills) is distinct from 'array'
     or jsonb_array_length(p_skills) not between 3 and 8 then
    raise exception 'a course has 3 to 8 areas' using errcode = 'check_violation';
  end if;
  if (select count(distinct lower(trim(s ->> 'name'))) from jsonb_array_elements(p_skills) s)
     <> jsonb_array_length(p_skills) then
    raise exception 'two areas have the same name' using errcode = 'check_violation';
  end if;

  select exists (
    select 1 from jsonb_array_elements(p_skills) s
    where not exists (
      select 1 from public.course_skills k
      where k.course_id = p_course_id
        and k.id = (s ->> 'id')::uuid
        and k.name = trim(s ->> 'name')
    )
  ) into v_changed;

  delete from public.course_skills k
  where k.course_id = p_course_id
    and not exists (
      select 1 from jsonb_array_elements(p_skills) s where (s ->> 'id')::uuid = k.id
    );

  update public.course_skills k
  set name = trim(s.value ->> 'name'), position = s.ordinality
  from jsonb_array_elements(p_skills) with ordinality s
  where k.course_id = p_course_id and k.id = (s.value ->> 'id')::uuid;

  insert into public.course_skills (course_id, position, name)
  select p_course_id, s.ordinality, trim(s.value ->> 'name')
  from jsonb_array_elements(p_skills) with ordinality s
  where not exists (
    select 1 from public.course_skills k
    where k.course_id = p_course_id and k.id = (s.value ->> 'id')::uuid
  );

  if v_changed and v_deck_id is not null then
    update public.items set skill_id = null
    where deck_id = v_deck_id and skill_id is not null;
  end if;
end;
$$;

revoke execute on function public.save_course_skills(uuid, jsonb) from public, anon;
grant execute on function public.save_course_skills(uuid, jsonb) to authenticated;
