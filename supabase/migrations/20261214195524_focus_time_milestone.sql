-- Focus time can be booked on a milestone that has no activities yet (see
-- "Focus: projects" in SPEC.md). A stretch is booked on an activity, on a
-- milestone, or (both null) on the project as a whole; never on both.
-- As with activity_id, the only change ever made to a stored row is this
-- column becoming null when its milestone is deleted.

alter table public.focus_time add column milestone_id uuid;
alter table public.focus_time add constraint focus_time_milestone_fkey
  foreign key (milestone_id, user_id) references public.milestones (id, user_id)
  on delete set null (milestone_id);
alter table public.focus_time add constraint focus_time_one_target_check
  check (activity_id is null or milestone_id is null);

create index focus_time_milestone_id_idx on public.focus_time (milestone_id);
