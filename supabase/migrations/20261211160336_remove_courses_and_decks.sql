-------------------------------------------------------------------------------
-- Removing a course or a deck.
--
-- A removed course or deck is hidden, not deleted: deleting a deck would
-- delete its items and cards, and with them their rows in review_events
-- (foreign keys "on delete cascade"), which must stay (CLAUDE.md rule 1).
-- So the learning record, points and streak stay as they were; only the
-- course or deck disappears from every list and from the daily session.
--
-- A course and its deck belong together: removing either removes both.
-- Plain projects of the focus timer (kind 'project') have no learning record
-- and are still deleted for real (src/lib/focus-data.ts).
-------------------------------------------------------------------------------
alter table public.decks add column removed_at timestamptz;
alter table public.courses add column removed_at timestamptz;

-- security invoker (the default): the updates pass the same RLS checks as
-- any other update by the learner, so only their own rows change.
create function public.remove_deck(p_deck_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.decks
     set removed_at = coalesce(removed_at, now()), active = false, priority = false
   where id = p_deck_id and user_id = (select auth.uid());
  update public.courses
     set removed_at = coalesce(removed_at, now())
   where deck_id = p_deck_id and user_id = (select auth.uid());
$$;

create function public.remove_course(p_course_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.courses
     set removed_at = coalesce(removed_at, now())
   where id = p_course_id and user_id = (select auth.uid());
  update public.decks
     set removed_at = coalesce(removed_at, now()), active = false, priority = false
   where id = (select deck_id from public.courses where id = p_course_id and user_id = (select auth.uid()))
     and user_id = (select auth.uid());
$$;

revoke execute on function public.remove_deck(uuid) from public, anon;
revoke execute on function public.remove_course(uuid) from public, anon;
grant execute on function public.remove_deck(uuid) to authenticated;
grant execute on function public.remove_course(uuid) to authenticated;
