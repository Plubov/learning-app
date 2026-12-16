-- Lessons written in advance (see "Courses" in SPEC.md): while the learner
-- works on a lesson, AI writes the next one in the background, so starting
-- it does not mean waiting. That content is kept as a draft on the lesson
-- row: its items are not saved yet, because saving items creates their
-- flashcards (the items trigger), and a lesson counts as started once
-- prepared_at is set. Pressing "Start lesson" saves the draft like freshly
-- written content (save_lesson_content) and clears it.
--
-- draft: {"content": <validated lesson content>, "conversation": <a
--   validated conversation whose turns name their item by term> | null}
-- draft_at: when it was written (null = no draft).
--
-- The lessons table already has row level security restricting rows to
-- their owner; these columns are covered by the existing policies.

alter table public.lessons
  add column draft jsonb,
  add column draft_at timestamptz;
