-- The Today list of the Focus tab (see "Focus: projects" in SPEC.md): up to
-- five activities and course lessons planned for one day. Activities have
-- planned_for already; a course's next lesson is planned with this column.
-- courses keeps its row level security (owner only).

alter table public.courses
  -- The course's next lesson is on the Today list of this day (device date).
  add column lesson_planned_for date;
