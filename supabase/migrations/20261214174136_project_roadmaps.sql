-- Projects with a goal, a roadmap and activities (see "Focus: projects" in
-- SPEC.md).
--
-- A plain project (courses.kind = 'project') now has a goal of its own,
-- an optional "why" and an optional target date, a roadmap of 1 to 7
-- milestones, and activities: concrete things to do, each in a milestone.
-- A learning course keeps its goal and roadmap (courses.goal,
-- courses.roadmap); its own activities belong to a stage of that roadmap.
-- Time from the focus timer can be booked on an activity.

-------------------------------------------------------------------------------
-- courses: a project's goal may be empty (projects from before this change
-- start without one), plus "why" and a target date.
-------------------------------------------------------------------------------
alter table public.courses drop constraint courses_goal_check;
alter table public.courses add constraint courses_goal_check
  check (length(goal) <= 2000 and goal is nfc normalized
         and (kind = 'project' or length(trim(goal)) > 0));

-- Until now a project's goal held its name (the name is also in title).
update public.courses set goal = '' where kind = 'project';

alter table public.courses
  -- Why the goal matters to the learner; optional, shown under the goal.
  add column why text check (length(why) <= 500 and why is nfc normalized),
  -- When the goal should be reached; optional.
  add column target_date date;

-------------------------------------------------------------------------------
-- milestones: the roadmap of a plain project, in order.
-------------------------------------------------------------------------------
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  position int not null,
  title text not null
    check (length(trim(title)) > 0 and length(title) <= 200 and title is nfc normalized),
  due_date date,                 -- optional
  reached_at timestamptz,        -- set by the learner; null = not reached yet
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create index milestones_course_id_idx on public.milestones (course_id, position);
create index milestones_user_id_idx on public.milestones (user_id);

alter table public.milestones enable row level security;

create policy "milestones: owner can read" on public.milestones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "milestones: owner can insert" on public.milestones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "milestones: owner can update" on public.milestones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "milestones: owner can delete" on public.milestones
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger milestones_set_updated_at before update on public.milestones
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- activities: concrete things to do for a project or course. In a plain
-- project an activity belongs to a milestone (milestone_id); in a learning
-- course to a stage of courses.roadmap (stage). Never both.
-------------------------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  milestone_id uuid,
  stage int check (stage >= 0),
  position int not null,
  title text not null
    check (length(trim(title)) > 0 and length(title) <= 200 and title is nfc normalized),
  -- How long the learner expects it to take; optional, 15 minutes to 8 hours.
  estimate_minutes int check (estimate_minutes between 15 and 480),
  done_at timestamptz,           -- null = still open
  planned_for date,              -- on the Today list of this day (device date)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (milestone_id is null or stage is null),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade,
  -- Deleting a milestone deletes its activities.
  foreign key (milestone_id, user_id) references public.milestones (id, user_id) on delete cascade
);

create index activities_course_id_idx on public.activities (course_id, position);
create index activities_milestone_id_idx on public.activities (milestone_id);
create index activities_user_planned_idx on public.activities (user_id, planned_for);

alter table public.activities enable row level security;

create policy "activities: owner can read" on public.activities
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "activities: owner can insert" on public.activities
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "activities: owner can update" on public.activities
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "activities: owner can delete" on public.activities
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger activities_set_updated_at before update on public.activities
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- focus_time: the activity the time was spent on (optional). focus_time stays
-- append-only for the app; the only change ever made to a stored row is this
-- column becoming null when its activity is deleted (the time then stays
-- with the project).
-------------------------------------------------------------------------------
alter table public.focus_time add column activity_id uuid;
alter table public.focus_time add constraint focus_time_activity_fkey
  foreign key (activity_id, user_id) references public.activities (id, user_id)
  on delete set null (activity_id);

create index focus_time_activity_id_idx on public.focus_time (activity_id);
