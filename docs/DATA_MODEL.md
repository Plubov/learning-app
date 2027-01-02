# Data model

Status: draft 1, 2026-11-11. Postgres (Supabase).

Conventions for every table:
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null default auth.uid() references auth.users on delete cascade`
  (owner; filled in by the database, the app does not send it)
- `created_at timestamptz default now()`, `updated_at timestamptz` (kept
  current by the `set_updated_at` trigger)
- Row Level Security on; policy: `auth.uid() = user_id` for all operations
- A child row references its parent as `(parent_id, user_id)`, so it can only
  point at a row of the same user (plain foreign keys bypass RLS)
- Learner-facing text must be NFC-normalised; the database rejects other
  input (`term is nfc normalized`)

Exceptions: `profiles` uses `user_id` as primary key (one row per user);
`review_events` and `course_messages` have no `updated_at` (rows never
change); `ai_usage` can only be read by its owner (the server writes it).

## Content

### decks
A collection the user studies, e.g. "Korean".

| column | type | note |
|---|---|---|
| name | text | |
| subject | text | 'language', 'science' or 'general' (set by a course's plan) |
| target_lang | text | e.g. 'ko'; null for non-language decks |
| new_per_day | int | cap on new items per day |
| area | text null | no longer used since 2026-12-29 (areas of life were removed from the app) |
| removed_at | timestamptz null | set when the learner removes the deck (or its course); see below |

Removing a deck or course hides it instead of deleting it: deleting a deck
would delete its items and cards and, through their foreign keys, their rows
in `review_events`, which never happens (the learning record is
append-only). `remove_deck(p_deck_id)` and `remove_course(p_course_id)` set
`removed_at` on the course and its deck together and pause the deck; every
list and the daily session leave out rows with `removed_at` set. Points,
streak and statistics keep what was learned.

Daily limit: an item counts as introduced on the first review of any of its
cards (`items.introduced_at`). A session shows the due cards of introduced
items, plus the cards of the oldest not-yet-introduced items, up to
`new_per_day` minus the items introduced since local midnight. "Learn more"
in the app adds 10 items beyond that for the current session.

Order of new items: `new_position`, then `created_at`. Imports compute the
order in the app (`src/lib/learning-order.ts`): sections of the file are
spread evenly so similar words (colours, left/right) are not learned on the
same day, and a phrase comes after the words it contains. Word frequency is
not used yet (planned with AI levels in M3).

### items
The unit of knowledge.

| column | type | note |
|---|---|---|
| deck_id | uuid | |
| kind | text | 'vocab', 'grammar'; later 'fact', 'concept', 'method' |
| term | text | Korean word or name of the grammar point |
| meaning | text | translation or explanation |
| notes | text | example, usage hint |
| source_id | uuid null | where it came from |
| introduced_at | timestamptz null | null = not yet shown to the learner |
| new_position | int null | place in the deck's queue of new words (lower = sooner); null for words added by hand, which come first |
| skill_id | uuid null | the area of the course it belongs to (`course_skills`), chosen by AI; null = not sorted in yet, or its area was removed |
| lesson_id | uuid null | the lesson that introduced the item; deleting the lesson keeps the item |

Unique on (deck_id, kind, term) to prevent duplicates on import.

### item_links
Prerequisites: `from_item_id` must be known before `to_item_id`.
Unused for Korean vocabulary; needed for grammar and science.

### cards
One way of testing an item, with its own schedule.

| column | type | note |
|---|---|---|
| item_id | uuid | |
| card_type | text | 'recognition', 'production', 'listening'; later 'writing' |
| due_at | timestamptz | next review |
| stability | float | FSRS |
| stability_fast | float | FSRS-7 |
| difficulty | float | FSRS |
| scheduled_days | float | FSRS: interval in (fractional) days |
| learning_step | int | FSRS: position in the (re)learning steps |
| state | smallint | FSRS: 0 new, 1 learning, 2 review, 3 relearning |
| schedule_status | text | FSRS: 'new', 'learning', 'review' |
| reps | int | |
| lapses | int | |
| last_review_at | timestamptz null | |
| suspended | boolean | |

The FSRS columns mirror the card of `ts-fsrs` 6 `DefaultScheduler` (model
FSRS-7), in snake_case; the card's `cardId` is the row's `id`. Conversion
lives in `src/lib/scheduling.ts`. Recheck when upgrading `ts-fsrs`.
Unique on (item_id, card_type). Index on (user_id, due_at) for the "what is
due" query.

Cards are created by a trigger on items. In a language deck: recognition and
production for every item, plus listening for vocab items. In any other deck
(science, general): only recognition, a one-way card with the question
(`term`) on the front and the answer (`meaning`) on the back, self-graded.
Production cards that such items had before 2026-12-11 are suspended. A new listening card is shown only once
the item's recognition card has graduated (state review or relearning);
after that it follows its own schedule.

### exercises
A task touching several items.

| column | type | note |
|---|---|---|
| deck_id | uuid | |
| exercise_type | text | 'cloze', 'translation' |
| prompt | jsonb | what is shown |
| answer | jsonb | reference answer(s) |
| generated_by | text null | model id if AI-generated |

### exercise_items
Join table: which items an exercise involves, and `role`
('target' or 'context').

### sources
Pasted text, imports, later uploaded files.
`kind` ('paste', 'import', 'file'), `title`, `storage_path` null, `text` null.

An import keeps the complete file in `text`, including the parts that were
not turned into items (e.g. RemNote grammar cards, kept for M4).
`items.source_id` references `(id, user_id)`; deleting a source keeps its
items and only clears `source_id`.

Imports are saved through the database function `import_items` (deck, title,
file text, list of `{term, meaning}` in learning order). In one transaction
it reuses or creates the source, adds new vocab items with positions after
the deck's last `new_position`, and gives words already in the deck but not
yet introduced their new position (meanings are never changed). Importing a
file again therefore re-orders the words not yet learned. Returns
`{"added": n, "requeued": m}`. The items trigger creates the cards.

## Courses

### courses
A goal turned into a plan. See "Courses" in SPEC.md.

| column | type | note |
|---|---|---|
| kind | text | 'guided' (default), 'study' (a university course with uploaded material and homework) or 'project' (only a name, e.g. "Work", for the focus timer: no plan, lessons or deck; `goal` and `title` hold the name) |
| goal | text | what the learner typed (max 2000 characters); for a plain project its goal, empty for projects from before 2026-12-14 (until then it held the name, which is in `title`) |
| why | text null | plain projects: why the goal matters (max 500 characters) |
| target_date | date null | plain projects: when the goal should be reached |
| lesson_planned_for | date null | no longer used since 2027-01-02 (the Today list was removed); learning courses: the next lesson is on the Today list of this day (device date) |
| level | text null | what they already know |
| weeks | int null | wanted duration; null = the planner decides |
| minutes_per_day | int | default 20 |
| source_id | uuid null | pasted material (`sources`, kind 'paste') |
| deck_id | uuid null | the deck holding the course's items; created with the first plan |
| title, summary | text null | from the plan |
| roadmap | jsonb null | stages: `[{"title", "outcome"}]` |
| scheduled | boolean | default true; false = no week schedule, lessons in order at the learner's pace |
| planned_at | timestamptz null | null = no plan yet |
| plan_model | text null | model that wrote the current plan |
| content_lang | text null | language of the course's texts ('en', 'de', 'es', 'ko'); set from the app language by the first AI request (normally the plan) and then kept, so switching the app language does not mix languages in one course |
| area | text null | no longer used since 2026-12-29 (areas of life were removed from the app) |
| weekly_minutes | int null | time goal: minutes per week the learner wants to work on it (15 to 10080) |
| daily_minutes | int null | time goal: minutes per day (5 to 1440). At most one of the two is set; both null = no goal |
| focus_links | jsonb | no longer used since 2026-12-14 (the timer no longer pauses when the learner leaves); was the allowed links, `[{"label", "url"}]` |
| removed_at | timestamptz null | set when the learner removes the course; see "decks". Plain projects are deleted for real (they have no learning record) |

### course_skills

The areas of a course, the axes of its spider chart (see "Areas of a course"
in SPEC.md).

| column | type | note |
|---|---|---|
| course_id | uuid | |
| position | int | order of the axes, from 1 |
| name | text | at most 40 characters |

Saved through `save_course_skills(course, [{id, name}])`: replaces the list
(3 to 8 different names) in one transaction. If an area is new or renamed,
`items.skill_id` of the whole course is cleared, so everything is sorted in
again; reordering and removing keep the sorting of the others.

### milestones
The roadmap of a plain project (see "Focus: projects" in SPEC.md); 1 to 7
per project, enforced by the app. Deleted with the project.

| column | type | note |
|---|---|---|
| course_id | uuid | the project (`courses`, kind 'project') |
| position | int | order on the roadmap |
| title | text | 1 to 200 characters |
| due_date | date null | optional |
| reached_at | timestamptz null | set when the learner ticks it off |

### activities
Concrete things to do for a project or course. Deleted with the project,
and with their milestone.

| column | type | note |
|---|---|---|
| course_id | uuid | |
| milestone_id | uuid null | plain projects: the milestone |
| stage | int null | learning courses: index into `courses.roadmap`. Never set together with `milestone_id` |
| position | int | order within the milestone or stage |
| title | text | 1 to 200 characters |
| estimate_minutes | int null | 15 to 480 |
| done_at | timestamptz null | null = open |
| planned_for | date null | no longer used since 2027-01-02 (the Today list was removed); on the Today list of this day (device date) |

### focus_time (append-only)
One stretch of uninterrupted work on a course or project, measured by the
focus timer or spent in a long exercise session: `course_id`, `activity_id` or `milestone_id` (never both;
both null = the project as a whole), `started_at`, `ended_at` (device
time, at most 6 hours apart), `device_id`. Deleting an activity or
milestone sets its column to null; that is the only change ever made to a
stored row, so the time stays with the project. The app writes a row when the timer stops
counting (pause, finish, leaving the screen or the app) and every minute
while it counts, so closing the app loses at most a minute. Read and insert
only, like `review_events`; rows disappear only with their project (cascade)
or the account.

`study_days(time_zone, from)` returns all study time per course and day
(`course_id`, `local_date`, `ms`) since `from`, in the device's time zone:
`focus_time` plus the answer time of `review_events` (at most 5 minutes per
answer), leaving out answers given during a stretch of `focus_time` of the
same course, whose time is counted already. Today's share of a weekly goal
is not stored: it is computed in the app (`src/lib/focus.ts`) as what was
open of the weekly goal at the start of today, divided by the days left in
the week. `focus_totals(time_zone, today)`, timer time only, is no longer
called by the app since 2027-01-02.

`course_time(course_id)` returns all time ever spent on one project or
course: `timer_ms` (focus time), `lesson_ms` (`review_events.duration_ms`
of its lessons' answers) and `review_ms` (of flashcard reviews of its
deck), each answer counted at most 5 minutes and left out while the timer
ran on the course. It runs with the caller's
row level security, so another user's course gives zeros.

No longer called by the app since 2026-12-29 (areas of life were removed):
`area_stats(since)` returns per area of life the time (`time_ms`: focus
time started since then, plus answer time of lesson answers and flashcard
reviews, at most 5 minutes each; flashcards count for the area of the
deck's course, else the deck's own) and `milestones` (project milestones
reached plus lessons completed since then). Areas with neither are left
out. Runs with the caller's row level security. `life_areas()` is the
fixed list of areas.

### lessons

| column | type | note |
|---|---|---|
| course_id | uuid | |
| position | int | order within the course |
| stage | int | index into `courses.roadmap` |
| week | int | timeline: week of the course, from 1; not shown when the course is not scheduled |
| title, summary | text | |
| objectives | jsonb | list of strings |
| explanation | jsonb null | written once, when the lesson is prepared. Since 2026-12-11: `{"version": 3, "lang", "units": [{"term", "style": "word" or "idea", "title", "parts": [{"text", "target"}], "example": {"text", "note"}, "exercises": [...]}], "review": [...], "test": [...]}`. One unit per item, in teaching order, naming its item by `term` (the items have no ids yet when the content is written): `style` says how it is introduced (a word like a flashcard; an idea with the headline `title` and one sentence `parts`), `example` is a sentence using it with its translation or what it shows (`note`), and `exercises` are 1 or 2 questions using it, shown right after it. `review` and `test` are the exercises of the repetition and the final test. Every question is as in `practice` but with `term` instead of `item_id`. `lang` is the language of the text, `target` marks text in the language being learned (for reading aloud). Older lessons keep their older shapes, which the app still runs: `{"lang", "steps": [{"title", "parts", "example"}], "key_points", "drills"}` (drills from 2026-11-27), steps with `parts` only, and before 2026-11-16 `{"intro", "key_points"}` |
| prepared_at | timestamptz null | null = not started, no items yet |
| learned_at | timestamptz null | lessons before 2026-12-11: first time the guided run ("Learn") was finished; since then set together with `completed_at` |
| material_refs | jsonb null | study courses: the sections of the material this lesson is written from, `[{"source", "index"}]` |
| material_at | timestamptz null | when those sections were chosen; material read later makes the choice stale |
| practice | jsonb null | latest extra practice: `{"questions": [{"item_id", "kind", "prompt", "options", "answer", "alternatives", "translation", "explanation"}]}`. `kind` is "build", "gap" or "translate" in language courses since 2026-12-11, "gap", "typed" or "choice" in others; older practice also has "cloze" (a gap with options to pick). For "build", `answer` is the sentence and `options` the extra wrong words; for "gap" and "cloze", `prompt` has one gap `___`, `answer` fills it and `translation` is the whole sentence in the learner's language; for "translate", `prompt` is the sentence to translate. `alternatives` are other right answers of a typed question (gap, translate, typed; missing before 2026-12-11); `options` are the choices of "choice" and "cloze". `translation` is missing in practice written before 2026-11-27. Practice written before 2026-11-16 also has `examples`, which the app no longer shows |
| practice_at | timestamptz null | |
| completed_at | timestamptz null | first time the lesson's session was finished (before 2026-12-11: the first finished practice session) |
| review_completed_at | timestamptz null | first finished review of the review stop after this lesson (every third lesson has one; see `src/lib/review-stops.ts`) |
| conversation | jsonb null | latest conversation (language courses), written with the lesson and again with extra practice; its turns are exercises of the lesson's repetition: `{"scenario", "partner", "turns": [{"item_id", "partner", "partner_translation", "answers", "hint"}]}`; `partner` and `answers` are in the language being learned, the rest in the learner's |
| conversation_at | timestamptz null | when the conversation was written |
| draft | jsonb null | the lesson written in advance, before the learner starts it: `{content, conversation}` (validated AI output; the conversation's turns name their item by term). Its items are saved, and become cards, only on "Start lesson", which also clears it |
| draft_at | timestamptz null | when the draft was written; null = no draft |

The jsonb shapes and their validators are defined once, in
`supabase/functions/_shared/course-schemas.ts`, used by the Edge Function
(to validate model output) and by the app (as types).

AI-written content is stored only through these database functions, called
by the Edge Function after validation:
- `save_course_plan(course, plan, model)`: creates the deck on the first
  plan, fills in the course, deletes the lessons not yet started and appends
  the new ones after the kept ones.
- `save_lesson_content(lesson, explanation, items)`: stores the explanation
  and creates the items (their cards come from the items trigger). Does
  nothing if the lesson is already prepared. A term the deck already has is
  skipped.

### course_messages
The tutor chat per course: `course_id`, `role` ('user', 'assistant'),
`content`, `plan_change` null (on a tutor message that proposes a change: the
instruction given to the planner when the learner agrees). Read, insert and
delete only.

## Learning record

### review_events (append-only)

| column | type | note |
|---|---|---|
| card_id | uuid null | set for card reviews |
| lesson_id | uuid null | set for quiz answers about an item of a lesson; null for card reviews and for exercise answers about an item the learner added (then card_id is null too). Never set together with card_id |
| exercise_id | uuid null | set for exercises; column added in M4 |
| item_id | uuid | one row per item involved |
| rating | smallint | 1 again, 2 hard, 3 good, 4 easy |
| correct | boolean null | null when the answer was not checked automatically |
| response | jsonb null | `{"type":"text","value":"..."}`, `{"type":"choice","value":"..."}` or `{"type":"dont_know"}` ("I don't know" on a typing card) now; later `{"type":"drawing","drawing_id":"..."}` |
| duration_ms | int | |
| reviewed_at | timestamptz | time on the device |
| device_id | text | for sync debugging |
| client_id | uuid null | made on the device for each card review; unique per user. A review sent again (offline outbox, lost answer on a weak connection) is recognised by it and not saved twice |

No update or delete policy exists for this table, and the API roles have no
UPDATE or DELETE privilege on it. Rows only disappear by cascade when the
whole account is deleted.
An exercise with three items writes three rows.

Card reviews are saved through the database function `record_review`, which
in one transaction updates the card's schedule, appends the event, sets
`items.introduced_at` on the first review and updates the day's row in
`daily_activity` (through `count_activity`). The app does not write these
separately. With `p_client_id` already stored it changes nothing and
answers with `duplicate: true`, so the app can safely send a review again.

Quiz answers are saved through `record_quiz_answer` (lesson, or null for an
item without one; item, correct, response, time): one event with rating 3 (correct) or 1 (wrong) and no card.
They count towards proficiency but do not move a card's schedule, and they
are not counted as reviews by the statistics or the reviews goal. They do
earn points for their day (see `daily_activity`); `response.exercise` says
which kind of exercise it was, which decides the points. `response.hinted`
is true when the learner tapped a word for its translation before
answering (the answer is stored as it was; the session does not count it
as right at the first try). `response.checked` is 'ai' when the app's own
comparison did not match the answer and the AI judged it (task
'check_answer'); `correct` is then the AI's verdict.

Lucky answers (since 2026-12-17): `record_review` and `record_quiz_answer`
give a right answer its points a second time about one time in eight
(`lucky_bonus`, random, decided in the database). The extra points are
stored with the event in `review_events.bonus_points` (0 otherwise, set
when the row is inserted, never changed), added to the day's points, and
returned as `bonus` next to the other keys. The database checks switch it
off with `set_config('app.lucky', 'off', true)`.

What an answer is worth is decided by the database function
`event_points(card_type, exercise, rating, correct)` and nowhere else: card
reviews not rated "again" earn 5 (recognition, listening) or 10
(production); a listening review with `correct` set is from when listening
cards were typed and keeps its 10. Correct practice answers (also those of
a lesson's session) earn 2 (match, per pair), 5 (choice, listen), 10
(typed, cloze, gap, talk) or 15 (build, translate).

The statistics screen reads its numbers from the database function
`review_stats` (time zone, card types, number of days). It only reads and
returns one jsonb value: today's reviews, "again" answers, study time and new
words; reviews per day; items not started / learning / known (known = every
card of the item in FSRS state review); cards due tomorrow and in the next
7 days. Days are counted in the device's time zone. Counting happens in
Postgres because the API returns at most 1000 rows per request.

### drawings (handwriting phase; not created before then)

| column | type | note |
|---|---|---|
| purpose | text | 'answer', 'note' |
| item_id / deck_id / source_id | uuid null | what a note is attached to |
| strokes | jsonb | list of strokes; each a list of points (x, y, t, pressure) |
| width, height | int | canvas size the strokes refer to |
| recognized_text | text null | result of handwriting recognition |
| image_path | text null | rendered image in Storage, if one was needed |

Large notes move their strokes to a file in Storage; the row keeps the path.

### item_mastery (view, later a materialised table)
Per (user_id, item_id): number of events, recent accuracy, estimated recall
probability from the FSRS state of its cards, last seen. Computed, never
edited directly.

### daily_activity
One row per (user_id, local_date), a summary of review_events for the daily
goal and streak (it could be rebuilt from the events).

| column | type | note |
|---|---|---|
| local_date | date | the day in the learner's time zone |
| time_zone | text | IANA name the day was counted in, so travel does not break streaks |
| reviews | int | reviews that day |
| new_items | int | items introduced that day |
| duration_ms | bigint | sum of answer times |
| goal | int | reviews needed that day; follows `profiles.daily_goal` until met, then fixed |
| points | int | points earned that day, by reviews and practice answers |
| points_goal | int | points needed that day; follows `profiles.daily_points` until met, then fixed |
| goal_met_at | timestamptz null | when the first of the two goals (reviews or points) was reached; null = not reached |

Written only by `count_activity`, which `record_review` and
`record_quiz_answer` call in the same transaction as the event. The app
passes the device's time zone (`p_time_zone`); an unknown name falls back
to `profiles.timezone`. Both functions return
`{"reviews_today", "goal", "points", "points_today", "points_goal", "goal_reached"}`:
`points` is what this answer earned, and `goal_reached` is true only for
the answer that reached the first of the two goals, which shows the
celebration. The total of all points is the sum of `points` over the days.
No delete policy: the history only disappears with the account.

The streak is computed in the app (`src/lib/streak.ts`): days in a row with
`goal_met_at` set or covered by a streak freeze, ending today, or ending
yesterday while today's goal is not met yet. With `profiles.streak_mode`
'weekly' it counts weeks (Monday to Sunday) in a row with the goal met on
at least `profiles.weekly_days` days, ending this week once it is reached,
or last week while this week is still open.

### streak_freezes (append-only)
One row per missed day covered by a streak freeze, so the streak goes on.

| column | type | note |
|---|---|---|
| local_date | date | the missed day it covers; unique per user |
| used_at | timestamptz | |

Freezes are earned, not bought: one for every 7 days in a row with the
goal met, at most 2 held (counted in the app, `src/lib/streak.ts`). The app
uses them on the first visit after missed days, when it holds enough for
all of them. The insert policy (`freeze_allowed`) accepts only a day before
today, in the learner's time zone, whose goal was not met; how many are
held is not checked by the database yet (like `daily_activity`, needed
before the shop).

### achievements (append-only)
Milestones unlocked, each once, with a ruby reward.

| column | type | note |
|---|---|---|
| achievement | text | key from `achievement_defs()`, e.g. `words_100`; unique per user |
| rubies | int | the reward |
| unlocked_at | timestamptz | |

Functions:
- `achievement_defs()`: the one place that lists them (key, measure,
  target, rubies). Measures: `words` (items introduced), `streak` (longest
  run of days with the goal met or frozen), `lessons` (lessons finished),
  `rubies` (points earned by answers), `focus_hours`, `lucky` (lucky
  answers).
- `achievement_measure(measure)`: the learner's current value.
- `achievement_list()`: every achievement with progress and `unlocked_at`.
- `unlock_achievements()`: unlocks all reached ones not unlocked yet and
  returns them (key, rubies), for the app to celebrate.

The insert policy (`achievement_reached`) accepts only a known
achievement, its own reward and a reached target.

### challenge_claims (append-only)
Rewards collected for challenges. A challenge is a target over a period
(today, or this week from Monday, in `profiles.timezone`); its progress is
derived from `daily_activity` and `focus_time`, never sent by the app.

| column | type | note |
|---|---|---|
| challenge | text | key from `challenge_defs()`, e.g. `day_cards` |
| period_start | date | first day of the period it was reached in |
| rubies | int | the reward |
| claimed_at | timestamptz | |

Unique per (user_id, challenge, period_start), so each reward is collected
once per period. Read and insert only; the insert policy accepts a row only
when `challenge_claimable` says it is the current period, the right reward
and the target is reached by the recorded activity. (`daily_activity` is
still writable by its owner, since `count_activity` runs as the caller;
locking it down is a separate change, needed before the shop.)

Functions:
- `challenge_defs()`: the one place that lists the challenges (key, period
  `day`/`week`, target, rubies). Day: `day_goal` (reach the daily goal,
  +10), `day_cards` (20 flashcard reviews, +5), `day_focus` (25 minutes of
  focus, +10). Week: `week_goals` (daily goal on 5 days, +40),
  `week_rubies` (500 rubies earned, +30), `week_focus` (2 hours of focus,
  +30).
- `challenges()`: every challenge with its current `period_start`,
  `progress` and whether it is `claimed`; what the app shows.
- `claim_challenge(challenge)`: collects a reached reward and returns the
  rubies; fails with "challenge not reached" or "already claimed".

Rubies are what the app calls points. The balance is the sum of
`daily_activity.points` (including lucky extra rubies) plus the sums of
`challenge_claims.rubies` and `achievements.rubies` (later minus what is
spent in the shop).

## AI

### ai_connections

| column | type | note |
|---|---|---|
| kind | text | 'api_key', 'openrouter', 'openai_compatible', 'managed' |
| provider | text | 'anthropic', 'openai', ... |
| base_url | text null | for openai_compatible |
| model | text | model id chosen by the user |
| secret_ref | text | reference to the encrypted key; the key itself is not in this table |
| is_default | boolean | |
| accepts_images | boolean | needed for grading handwritten work |

### sentence_glosses
Translations of the words of a Korean sentence in a lesson, for tapping a
word: `user_id`, `lang` (the course language), `sentence` (NFC, trimmed, at
most 300 characters), `words` (jsonb, `[{"word", "gloss"}]`, the
sentence's words in order, as split by `glossWords` in
`supabase/functions/_shared/course-schemas.ts`), `created_at`; unique per
user, language and sentence. Written only by the Edge Function (task
'gloss_sentences', service role, after validation); the owner can read and
delete. A cache: a sentence costs one AI call per learner and language.

### ai_usage
One row per AI call: `connection_id` (null while the server's own key is
used), `task` ('plan_course', 'prepare_lesson', 'generate_practice', 'chat', 'gloss_sentences', 'check_answer';
later 'generate_items', 'grade_answer'), `model`, `input_tokens`,
`output_tokens`, `cost_estimate` (US dollars, null if the price is unknown),
`ok`, `error` (why a failed call failed, at most 500 characters: the
service's code and message, "timeout", "cut off", or the validation reason,
which may quote a term; null when it worked). No prompt or response text. A
call whose answer failed validation is logged with `ok` false. Written only by the Edge Function with the service
role; the owner can read it. It also backs the daily limit per user.

`ai_usage_summary(since)` adds the caller's calls up per model and task
(calls, failed, cost, calls without a known price, the latest failure's
reason) for the cost overview in Settings (`src/lib/ai-costs.ts`).

## Profile

### profiles
`user_id` (primary key), `display_name`, `timezone` (IANA name, default
'UTC'; the app keeps it equal to the device's), `reminder_time`,
`daily_goal` (reviews per day, default 20), `daily_points` (points per day,
default 100; reaching either goal completes the day), `streak_mode`
('daily' or 'weekly', default 'daily') and `weekly_days` (1 to 7, default
5: days a week with the goal met for a weekly streak), `push_token` null,
`ai_light_model` and `ai_plan_model` null (the learner's own AI model for
the light and plan tasks, an OpenRouter id; null = the server's standard;
the Edge Function uses it only while it is on the allowed list in the
secrets `AI_LIGHT_MODELS` / `AI_PLAN_MODELS`), `areas` text[] null (the
5 areas of life; no longer used since 2026-12-29; checked by
`is_area_choice()`: exactly 5 different areas from `life_areas()`).
Created automatically for each new user by the `on_auth_user_created`
trigger.

## Open questions

- Shared decks between users (friends stage): copy on share, or shared rows?
- Conflict handling when two devices review the same card before syncing:
  events merge safely (append-only); card state is recomputed from events.

### sources: files of a course

Since study courses, a source can be an uploaded file of a course:

| column | type | note |
|---|---|---|
| course_id | uuid null | the course the file belongs to; deleted with the course |
| storage_path | text null | unused since files are stored in parts |
| part_paths | text[] | the file's parts in the Storage bucket `uploads`, in order: a photo is one part, a PDF is cut into parts of four pages |
| parts_read | int | how many parts AI has read into `text` so far |
| mime_type | text null | |
| role | text null | 'material', 'exercises' or 'notes', as AI judged the file |
| read_at | timestamptz null | when the last part was read; null = not (completely) read yet |

### homework

One task and the learner's handwritten solution, with what AI read and found.

| column | type | note |
|---|---|---|
| course_id | uuid | |
| task | text null | typed, or read by AI from `task_path`; one of the two is set |
| task_path | text null | photo of the task in Storage |
| solution_paths | text[] | photos of the solution, in page order (at most 6) |
| mode | text | 'check' (grade it) or 'hint' (help with the next step) |
| transcription | text null | the solution as AI read it |
| result | jsonb null | `{"verdict": "correct", "partly", "wrong", "unreadable" or "open", "score": 0..100, "summary", "steps": [{"text", "ok", "comment"}], "hint"}` |
| model | text null | |
| checked_at | timestamptz null | null = not checked yet |

### Storage bucket `uploads`

Private, 10 MB per file, JPEG, PNG, WebP and PDF only. A file's path is
`<user id>/<course id>/<unique name>`; the policies on `storage.objects`
allow reading, adding and deleting only inside the folder named after one's
own user id.

### decks: study settings

| column | type | note |
|---|---|---|
| active | boolean | default true; false = paused, not in the daily session |
| priority | boolean | default false; the learner's current priority |
| exam_date | date null | exam on the deck's content; changes ts-fsrs's maximum interval and desired retention until then |
