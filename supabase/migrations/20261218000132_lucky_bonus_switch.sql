-- Lucky answers can be switched off for one transaction with
-- set_config('app.lucky', 'off', true), so the database checks in
-- supabase/tests/ get the same points every time. It can only take the
-- extra rubies away, never add them.
create or replace function public.lucky_bonus(p_points int)
returns int
language sql
volatile
set search_path = ''
as $$
  select case
    when coalesce(current_setting('app.lucky', true), '') = 'off' then 0
    when p_points > 0 and random() < 0.125 then p_points
    else 0
  end;
$$;
