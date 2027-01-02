# Product specification

Status: draft 1, 2026-11-11.

## Goal

A learning app whose core is a knowledge model: a per-user record of what the
learner knows and how well, built from every review, quiz and exercise. All
content shown to the learner is chosen or generated from that record.

Spaced repetition and active recall are the primary method. Everything else
supports them.

## Stages

1. Personal use: Carlos studies Korean with it every day.
2. Friends: shared as a web link and Android APK.
3. Public: app stores, privacy policy, optional paid managed AI.

## Platforms

Android (test device: Pixel 7), web browser (also the first way to use the
app on the iPad Air test tablet), later native iOS and iPadOS. Data syncs through one
backend; a user sees the same state on every device.

## The learning session

1. Due reviews, scheduled by FSRS. Always first, never skipped.
2. New items, capped per day (user setting).
3. A few exercises targeting the weakest items.

Exercise results are written to the same event log as card reviews and
influence mastery, but do not replace a scheduled review.

## Without a connection

Flashcards work without a connection (Carlos, 2026-12-21: short losses of
connection made the app unusable), on the website as well:

- A rating is kept on the phone first (the outbox, `review-outbox.ts`) and
  the next card comes at once; the outbox sends the ratings in the order
  made, in the background, whenever there is a connection (at once, when
  the connection comes back, when the app comes to the front, every 20
  seconds). Each carries an id made on the phone (`review_events.client_id`):
  one sent again after a lost answer is saved only once. A rating the
  database refuses is kept aside and counted, never dropped. Scheduling
  runs on the phone anyway (ts-fsrs), so nothing waits for the server.
- The cards of today's session are kept on the phone whenever they are
  loaded (Home does it on every visit; `card-cache.ts`), and each rating
  updates the kept card. Without a connection (or no answer within 12
  seconds) a session starts from them; ratings still waiting are laid over
  freshly loaded cards, so a card rated offline does not come back.
- Points, lucky bonuses and the daily goal are decided by the database:
  they appear when the ratings arrive. The card screen shows "Offline" and
  "N waiting to sync" while that is so. No streak freeze is used while
  ratings are waiting (they may complete the day that looks missed).
- Home says it is offline instead of an error, and the daily session is
  the flashcards alone. The AI check of typed answers is skipped offline.
- The website opens without a connection: a service worker
  (`public/sw.js`) keeps the app's files; the page itself comes from the
  network first, so a new version is always picked up.
- Starting without a connection keeps the learner signed in: the login
  token (valid an hour) cannot be renewed offline, and supabase-js retries
  for about half a minute and then reports no session. The app then opens
  with the session kept on the phone (at once when the device knows it is
  offline, otherwise after 3 seconds; `session.tsx`); it is renewed when
  the connection is back, and supabase-js removes it only when the sign-in
  was really refused.
- After the last card the end waits up to 1.5 seconds for the last ratings
  to arrive, so the points and the daily goal page are not missed; the
  daily session's plan waits at most 12 seconds before it starts the
  flashcards from the phone. A rating that arrived twice (`23505`) counts
  as saved; passing database errors are retried. Two tabs share one
  outbox (each merges what the other stored before writing).
- Lessons, courses and everything with AI still need a connection
  (lesson answers: later, the same outbox).

## Knowledge model

- Item: the smallest thing that can be known. For Korean: a word or a grammar
  point. For later subjects: a fact, concept or method.
- Card: one way of testing an item. One item has several cards.
- Exercise: a task that involves several items (a sentence, later a problem).
- Review event: one answer to one card or exercise.
- Mastery: per item, derived from the events.
- Prerequisite links between items (used from the science phase on).

## Korean (first subject)

Starting point: learner reads Hangul, knows a little basic vocabulary.

Card types:
- Recognition: Korean shown, recall the meaning.
- Production: meaning shown, type the Korean in Hangul, or press
  "I don't know": the answer is shown and one "Continue" records the
  card as "Again", so it comes back later in the session. On the web (a
  computer usually has no Korean keyboard installed) Korean fields type
  Hangul from the Latin keys in the standard two-set layout (r = ㄱ, k = ㅏ)
  and show an on-screen Korean keyboard; "한 → A" switches to Latin letters.
  Keys count by position, as on a real Korean keyboard, so the computer's
  layout matters: US (QWERTY) or German (QWERTZ, Z and Y swapped). Chosen
  per device, first guessed from the browser language.
  Phones and tablets use their own Korean keyboard.
- On the web, Enter presses the page's main "Continue" (lesson pages,
  after an answer's feedback, at the end of a session), unless a field is
  being typed in or a button has the keyboard focus. The Enter that checks
  a typed answer does not also skip its feedback.
- Listening: Korean spoken by device text-to-speech, recall the meaning,
  then "Show answer" (Korean and meaning) and rate it, like recognition.
  It is not typed: typing what is heard would repeat the production
  card, which is the only flashcard with a typed answer.
- Typed flashcard answers are checked leniently (`answerCloseness` in
  `text.ts`): case, spaces, punctuation and blanks ("___", "~") do not
  matter, one alternative of "A / B" or both together count, and small
  typos are forgiven (none up to 3 letters, then one per 6 letters, at most
  3; Korean counted in jamo). The other speech level also counts: the
  formal -습니다 / -ㅂ니다 (-습니까) for the polite -아요 / -어요 and the
  other way round, irregular verbs included (반갑습니다 = 반가워요;
  `politeVariants` in `politeness.ts`). The stored word with a particle
  attached also counts (이름이, 이름은 for 이름; the particle's form must
  fit the word's last letter; `withParticle`). Such an answer counts as right and
  shows "Close enough" with the exact form on the card. Lesson exercises
  stay strict about words and endings, except that the other speech level
  is accepted there too (`typedMatches`). Korean typed on a flashcard that
  matches none of this is checked by AI (`checkAnswer`, kind 'flashcard'):
  another word with the same meaning (여자 for 여성) counts as right and
  shows "Also right", with a line on how the two differ; it is stored with
  `checked: 'ai'`. Without AI (offline, daily limit, or no answer within 6
  seconds) the app's verdict stays; offline it is not even asked.
  "Can't listen right now" on a listening card takes all listening cards out
  of the current session without recording anything, so they stay due and
  come back in the next session ("I can listen now" at the end of the
  session brings them back).
- Question and answer (decks that are not a language: science, general,
  made by a course or by hand as "Another subject"): one card per item, one
  way only. The question is on the front; "Show answer" turns it, and the
  learner rates it like recognition.

A course or deck can be removed at the bottom of its screen (a second tap
confirms). It disappears from the app, but what was learned stays in the
learning record, statistics and points.

Exercise types:
- Cloze: sentence with one word or ending blanked out.
- Translation: short sentence, graded by AI against a reference answer.

Rule for generated sentences: use only items the learner has already been
introduced to, plus the items being targeted.

Grammar points (particles, verb endings, speech levels) are items like words.

Input paths:
- Import existing cards from a RemNote export.
- Paste a word list or text; AI proposes items and cards; the learner confirms
  before anything is saved.
- Later: upload files (PDF, images) and state learning goals.

## Courses (lessons beyond flashcards)

A course turns a learning goal into a plan and then into lessons. It works
for any subject; its items, cards and reviews are the same knowledge model as
everywhere else (a course owns a deck).

Progress: every course shows how far along it is, from 0 to 100 % (the
share of its lessons finished, rounded down; `progressPercent`), on its
card and on its page, with a bar. At the end of a lesson (on its own or in
the daily session) the result page shows the course's bar moving from
before to after the lesson, with "+N %"; a lesson finished before does not
move it (`markLessonCompleted` returns both values).

Creating a course: the learner states a goal, optionally what they already
know, minutes per day, a number of weeks, and pasted course material (a
syllabus, notes, a video transcript; at most 150,000 characters). Later: PDF
upload, then video (which needs transcription first).

AI is used in three places, and only there:

1. The plan, once per course, with the strong model: a roadmap (2 to 8
   stages, each with an outcome), the lessons in order, and a timeline (each
   lesson has a week). A learner who wants no schedule gets a plan without
   weeks: the lessons in order, at their own pace. It is made again only
   when the learner asks for a change. Lessons already started are kept; the rest is replaced.
2. A lesson's content, once per lesson, with the small model, when the
   learner first presses "Start lesson": 3 to 6 items, one unit per item
   (how it is introduced, an example sentence and 1 exercise, 2 for a
   grammar point that needs it, that uses it in new sentences; the example
   differs from the one on the flashcard and the exercises differ from
   both), 3 to 5 review exercises across the lesson, 2 or 3 test exercises
   (about 10 minutes; one run shows at most 7 review and 3 test exercises,
   so older, longer lessons are shorter too). Every exercise and every
   answer in the conversation uses only what the learner has learned: the
   lesson's items, earlier lessons' items, words they added and what they
   knew before the course (the conversation call gets that list)
   and, in language courses, a short conversation (3 or 4 turns, written
   by a second, small call right after, because the AI service limits how
   large the answer format of one call may be). The items become cards and
   enter the normal daily reviews. So the learner rarely waits for this,
   the next lesson is written in advance (task 'preload_lesson'): while a
   started lesson is open, while the course page of a begun course shows
   its next lesson, and during a daily session (`src/lib/lesson-preload.ts`).
   It is kept as a draft (`lessons.draft`) and counts as not started: its
   items are saved, and become flashcards, only when the learner presses
   "Start lesson", which takes the draft without another AI call (unless
   one of its terms has come into the course meanwhile; then the lesson is
   written anew). A lesson still being written in advance is waited for,
   never asked for twice.
   "Regenerate" on a started lesson writes it anew with the learner's
   current model (task 'regenerate_lesson'): new units, examples,
   exercises and conversation around exactly the same items, because the
   items are cards with a review history (checked by `keepsTerms`). Only
   `lessons.explanation` and the conversation are replaced.
3. Extra practice, on demand, with the small model: 6 to 9 questions,
   chosen and graded in difficulty from the learner's proficiency per item,
   written as sentences, plus a new conversation in language courses.

The exercises are active: the learner produces the answer instead of
recognising it. Word tiles are tapped (to the end of the sentence, or
back) or dragged to their place in the sentence, back to the bank, or to
another place in the sentence (`src/components/session/build-exercise.tsx`);
while a tile is dragged over the sentence, the words of that row move
apart a little at the place where it would drop. A finger a little above
or below the sentence counts as on its nearest row. Language courses use sentence building with word tiles
for whole sentences (both directions, mostly into the language being
learned), gaps typed or picked (cloze) for single words, forms and endings,
and at most one whole sentence typed per lesson or practice round, since
typing sentences on a phone takes long. Lessons written before this rule
get the same mix in the app: a session keeps one sentence translation to
type (in the final test when there is one) and turns the others into
sentence building (`src/lib/exercise-mix.ts`). Other courses use typed gaps in a statement, rule or formula,
short typed answers and, at most once or twice, multiple choice for a
situation to apply a rule to. A typed answer is right when it equals the
answer or one of the alternatives the AI gave, ignoring case, spaces,
punctuation and the Unicode form; a near miss is not accepted, but the
learner can press "My answer was right" (a typo, another correct
wording), which counts it as right. In Korean the subject "I" (저는, 제가,
나는, 내가) may be left out or added in any sentence answer.

Everything else is fixed code; the model only fills the slots. Answers are
checked in the app; only a conversation answer or a typed sentence
translation that matches none of the model answers is sent to AI
(`checkAnswer`, task 'check_answer'), which judges meaning and grammar and
gives one sentence of feedback ("Checking your answer…" meanwhile). Its
verdict is used directly and stored with the answer (`response.checked`
'ai'); when the check fails, the app's own verdict stands.

The lesson page shows only the lesson's number and title and one button:
"Start lesson" (the first time: AI writes the lesson, then it runs),
"Continue lesson" or, once done, "Practise again". Below it, small and
only after the lesson was started: "Teach me again" (the introduction
once more, no AI), "Extra practice" (new exercises from AI) and
"Regenerate" (asks first, then writes the lesson anew). There is
no description and no separate learn and practise part.

A lesson is one full-screen session, one page at a time, with a progress
bar, a close button and a sound switch on top and the action at the
bottom (`src/lib/lesson-run.ts`):

1. Introduction: each item on its own page, then at once 1 or 2
   exercises that use it. A word or phrase looks like a flashcard (the
   word large, its meaning, an example sentence); a grammar point or a
   concept has a headline, one sentence, the pattern and an example.
2. Repetition ("Now use it all"): the review exercises mixed, with the
   conversation's turns in the middle (language courses). An exercise
   answered wrongly here or in the introduction comes back once at the
   end of this part.
3. Final test: a few exercises without help; mistakes do not come back,
   and the result page shows the test score.

Rewards: a session's progress bar starts a little filled. About one right
answer in eight is a lucky answer: its rubies count twice, and a gold
"Lucky ×2!" bursts beside the rubies (also in flashcard reviews).

The result page has the score, the best streak, the points and confetti;
the medal (all right at the first try) or star pops in, then the title
and the numbers come in one by one and count up.
Finishing the session marks the lesson done (closing early does not).
"Practise again" runs the repetition (now with the introduction's
exercises mixed in) and the test, without the introduction.

Under an exercise, and in the red panel after a wrong answer, a small
"Teach me again" link shows the item's introduction page again, then
returns to the exercise (not in the test or the conversation).

Feedback: after each answer a green or red panel gives the verdict, the
right answer and the explanation, with a sound and a small animation; a
combo counter shows answers right in a row ("3 in a row"; stronger at 3,
5 and 10, and it simply fades when an answer is wrong), and the points
counter shows "+N" rising from the ruby when points are earned. Every answer
is stored in `review_events` with the kind of exercise in
`response.exercise` and earns points; it counts for the daily goal and
for proficiency. An answer is stored when the learner moves on, so "My
answer was right" can still change it. With "Auto sound" on, each page is
read aloud by the device's text-to-speech, switching voice between the
learner's language and the language being learned; a prompt in the
language being learned is read too, a translation never.

Lessons prepared before 2026-12-11 keep their content: their old
introduction cards and exercises run first, then their practice.

Sound: one stored switch turns automatic reading aloud and the sound
effects on or off, in reviews, lessons and practice. The effects are three
small WAV files in `assets/sounds/`, generated by `scripts/make-sounds.js`.

Proficiency (0 to 1 per item) is computed, never stored: from the FSRS state
of the item's cards (how stable the memory is, reduced when long overdue)
and the latest five quiz answers about it, including Gym answers about words
the learner added (they have no lesson). A lesson's proficiency is the
average of its items. Rules: `src/lib/proficiency.ts`.

A lesson is done once its session was finished. (Lessons from before
2026-12-11 may also be marked learned but not done; they continue with
practice.) The next lesson of a course is the first one in order that is
not done.

Review stops: after every third lesson the path has a review stop, which
repeats everything learned so far (all lessons up to the stop). Its
session is made without AI: the eight weakest items (by proficiency) get
one exercise each, taken from the exercises already written for their
lessons (translating, sentence building and gaps first), or made from the
items when there is none (pick the meaning, by ear in language courses),
plus one round of matching pairs. A stop can be done once its lessons are
finished; until it is done it is the next step of the course (on the
course screen, the home screen and the course list), before the next
lesson, also when later lessons were done first. Its answers are stored
like practice answers. Rules: `src/lib/review-stops.ts`.

Word translations (Korean courses): every Korean word shown in a lesson,
practice or review stop (introductions, examples, exercise prompts, the
partner's line) is underlined with dots and can be tapped; a small box
under the text shows what the word means in that sentence, and the word is
read aloud. The first tap on an untranslated sentence asks the AI for all
untranslated sentences of the session at once (`gloss_sentences`); the
translations are stored and reused (`sentence_glosses`). Answers and
options are not translated before answering. Tapping before answering is
noted in the answer (`hinted`), and a hinted answer does not count as
right at the first try.

Conversations (language courses) are part of the lesson's repetition.
Each turn is one exercise: the scenario and the partner's line are shown
and read aloud (translation on request), and the learner answers
by speaking or typing. Two kinds of turns:

- Guided (almost all): what to answer is always shown under the line
  ("Your answer: Say that you are listening to music right now."), so
  clearly that the model answers follow from it; it covers the lesson's
  items.
- Free: any grammatical answer that fits the conversation, even loosely,
  is right; a short note replaces the hint. Only in extra practice (the
  last turn, `withFreeTalk` in `src/lib/exercise-mix.ts`); never in the
  daily session (Carlos, 2026-12-29) or a lesson's own run, which practise
  exactly what is shown. The AI check judges it in its free mode.
 The app checks the answer itself
(`src/lib/talk.ts`): spaces and punctuation are ignored, Korean is
compared letter by letter (jamo), and an answer at least 75 % like one of
the answers counts as right, so a misheard sound does not fail it. Answers
are stored like other answers (exercise "talk", `response.type` "speech"
or "text") and earn 10 points.

Speech recognition: Expo has no module for it and Expo Go cannot load
one, so speaking works in the web version, with the browser's own
recognition (Chrome and Edge on computers and Android, Safari; it needs a
connection, and the browser asks once for the microphone). In the phone
app and in browsers without it, answers are typed. A development build
with a recognition package would bring it to the phone app later.

The app has four tabs at the bottom, from left to right; it opens on Home.
Swiping left or right on a tab moves to the next one (the header with the
goal stays in place). All four tabs are drawn and load their data right after
the app opens (top tabs with `lazy` off) (`useFocusQuery` loads when a screen is drawn and again when
it comes into view), so a swipe shows them ready:

- Stats has the statistics and the daily goals.
- Home is for getting started quickly. It greets the learner with their
  total rubies and streak. The main button is the daily session (see
  "Daily session"), with its length and what is in it; below it, smaller,
  the flashcards on their own (violet).
- Courses & decks (labelled "Courses" in the tab bar) shows every course as
  a big coloured slide with its next lesson (or due review stop), its
  progress and a button that starts it; swiping (or the dots below)
  changes between courses, and tapping a slide opens the course. Below are
  the word decks with their switches.
- Focus is the study timer (see "Focus timer").

Every tab has the same header: a settings button (gear) at the top left
that opens the settings, the
tab's title, and below them today's goal as a slim bar (points and reviews;
the bar fills with whichever is further along). Tapping the bar unfolds the
points of the last 7 days as a line, with the daily goal as a dashed line,
the streak and a link to Stats. The header stays in place while the tab
scrolls.

The floating tab bar stays on every screen opened from a tab; it is hidden
only during lessons, reviews and the focus timer.

Flashcards are colour coded violet wherever they are offered.

Every other screen (a course, a lesson, the review session, the timer, the
settings) opens above the tabs and covers the tab bar.

Settings hold every setting of the app in one place: app language,
reading aloud automatically (with answer sounds), voices, the computer's
keyboard layout for Korean typing (web only) and the account with
sign-out. Sessions keep a quick sound switch of their own; it changes
the same setting.

The course screen shows the course as a path: every lesson is a round stop
on a winding trail, after every third lesson a review stop (violet, 🔁),
every stage a signpost, the goal at the end. Finished
stops are green (lessons with one to three stars, from proficiency), the
current one is larger and pulses. Above the path: progress, the button into
the next step (a due review, or the next lesson), and the course's tools.

A week schedule can be removed on the course screen without AI (the lessons
and their order stay); adding one back goes through the tutor. The course screen
shows the roadmap, how many lessons are done and, when the course has a
week schedule, the current week and whether the learner is behind.

Tutor chat: per course, with the small model. The learner asks questions
about the subject or asks to change the plan (goal, pace, order, topics).
The tutor cannot change the plan itself: it proposes the change, and the
learner applies it with a button, which runs the planner again.

## Handwriting and tablets (later phase)

Tablets run the same app with a wider layout. Handwriting is an input method
added to the existing model, in three steps of rising difficulty:

1. Writing cards: the learner writes a character or word by hand. First
   version is self-graded (correct form shown afterwards, learner rates).
   Second version checks the writing automatically with on-device handwriting
   recognition. Use: alphabets and scripts (Hangul, kana, Cyrillic, ...),
   and vocabulary production by hand.
2. Handwritten exercises: the learner solves a maths or physics problem by
   hand. Graded by self-assessment against a shown solution, or by sending an
   image of the work to an AI model that accepts images.
3. Handwritten notes: free pages attached to items, decks or sources.
   Deliberately minimal (pen, eraser, undo, pages); not a full note-taking app.

Principles:
- Handwriting is stored as strokes (points with time and pressure), not only
  as an image. Images are rendered from strokes when needed.
- Works with a finger on a phone; a stylus improves it but is not required.
- Recognition runs on the device where possible, so handwriting need not
  leave the device.

## AI connectivity

One internal interface, several interchangeable connections:

1. User's own API key (Anthropic, OpenAI, Google, others).
2. OpenRouter account connection (one-click, user pays OpenRouter).
3. Any OpenAI-compatible endpoint (self-hosted or local models).
4. Later: "Sign in with ChatGPT" plan usage, if open to this app.
5. Later: managed default model, billed by us.

Claude subscriptions cannot be connected; Anthropic permits API keys only.

The user picks connection and model in settings. One tested default model is
recommended. The app works without AI for plain reviewing.

Current state: no user connections yet. The server holds the provider keys
(Anthropic, OpenRouter) as Edge Function secrets, used for every account,
with a daily limit of AI calls per user. Code asks for a tier ('plan' =
strong model, 'light' = small model, 'read' = reading files), never for a
model; which provider and model a tier means is decided in one place on the
server (today from secrets, per tier, later from the user's own choice), so
letting users pick their model needs no change to screens or prompts.

Own model per tier (Settings → AI models): for "Lessons and translations"
(light) and "Course plans and homework checks" (plan) the learner picks the
standard or one of the models on the server's allowed lists (secrets
`AI_LIGHT_MODELS`, `AI_PLAN_MODELS`: OpenRouter model ids, comma-separated;
nobody can pick a model outside them). Each row shows the model's price per
million tokens (from OpenRouter's public model list) and the learner's own
calls and average cost per call over 30 days (from `ai_usage`), so models
can be compared by switching. The choice applies from the next call;
requests with files (homework photos, uploads) always use the standard,
as a chosen model may not read images or PDFs. Reading files ('read' tier)
cannot be chosen.

## Gamification

- Rubies: the app's currency. The app calls them rubies; the database and
  the code still call them points (`points`, `event_points`), so nothing
  had to be migrated. Every answer earns rubies (points) by how hard its kind of exercise is,
  and a wrong answer earns none. A matched pair 2; a multiple choice, a
  listening choice or a flashcard that is only looked at (recognition,
  listening) 5; a typed answer
  (in practice or on a flashcard), a filled gap (picked or typed) and an
  answer in a conversation 10; a sentence built from word tiles or
  translated by typing 15.
  A flashcard earns its points unless it is rated "Again". The values live
  in one place, the database function `event_points`.
- Daily goal: two goals, and reaching either one completes the day: a
  number of reviews (default 20) or a number of points (default 100), both
  changeable on the statistics screen. Flashcard reviews earn points too,
  so the points goal can be reached by reviews, by practice, or by a mix.
  Reaching the day's goal is celebrated only at the end of a session, never
  in the middle (that would invite stopping): after the last card or
  exercise a page of its own swings in (the flame drops in spinning, the
  streak turns over, a short vibration) and flies out to the result page
  (`GoalTransition`). In the daily session a goal reached in the flashcards
  is celebrated after the lesson part.
- Daily streak: days in a row with the goal reached. Today only breaks it
  once the day is over. Changing the goal never changes past days. While
  it runs and today's goal is not met, Home warns that it ends tonight,
  with the rubies and hours left; tapping the warning starts the daily
  session.
- Streak freezes: one is earned for every 7 days in a row with the goal
  (at most 2 held, shown beside the streak on Home and explained on
  Stats). After missed days, the next visit uses as many as are needed,
  if there are enough for all of them, and Home says once that a freeze
  kept the streak going.
- Weekly streak (Stats → Streak → "Days a week"): weeks in a row with the
  goal reached on 1 to 7 chosen days (default 5). Home warns when every
  day left in the week is needed.
- Achievements: milestones, each unlocked once with a ruby reward: words
  learned (10 to 1000), streak (3 to 365 days), lessons finished (1, 10,
  50), rubies earned (1000, 10000), hours of focus (10, 100) and 10 lucky
  answers. The database decides when one is reached; the app checks after
  every session and on Home, celebrates each new one over the screen, and
  Stats lists all of them with their progress.
- Challenges: targets for the day and the week that give extra rubies,
  e.g. 20 flashcards today (+5) or the daily goal on 5 days this week
  (+40). Progress is worked out by the database from what was recorded;
  a reached challenge is collected with a tap, once per day or week. The
  list is in the database (`challenge_defs`, see DATA_MODEL.md).
  Home shows the three closest to done (ready ones first) with a link to
  the Challenges screen, which lists today's and this week's. A reached
  challenge has a "Collect +N" button; collecting pops up a ruby with the
  reward. The ruby total on Home and Stats includes collected rewards.
- Shop (later): spend rubies on decorations; the balance is what was earned
  minus what was spent.
- Reminder notifications at a user-chosen time.
- Later: share card through the system share menu; accountability partners
  or small groups with shared streaks.
- Social media account linking: undecided.

## Privacy

- Accounts are separated by Row Level Security.
- Signing in is by email and password. A new account is made on its own
  screen ("New here? Create an account" on sign-in), where the email and
  the password are each typed twice and must match (`src/lib/sign-up.ts`);
  Supabase then sends a confirmation link. New accounts are allowed
  ("Allow new users to sign up" is on in Supabase Auth), although the
  address is public; the daily AI limits cap what one account can use.
- Signing in with Google (on) or Facebook (not set up) (`src/lib/oauth.ts`): each button
  appears on the sign-in screen only once that provider is switched on in
  Supabase Auth (the app reads Supabase's public auth settings). An existing
  account with the same email is used for it.
- Admin access to user content is restricted and, from the friends stage on,
  not used for looking at content.
- User API keys encrypted at rest. No logging of prompts or content. (The
  tutor chat is stored in the learner's own rows, like their other content.)
- Privacy policy before the friends stage; it names the AI provider the
  user's material is sent to. Account deletion built in.
- End-to-end encryption: not planned (incompatible with server-side AI).

## Out of scope for the first version

Offline mode, iOS build, file uploads, payments, social features,
self-hosting the backend, handwriting and tablet layout.

## Study courses

A second kind of course (`courses.kind = 'study'`), for university work. It
has everything a guided course has, and in addition:

Material. The learner uploads what the course gives them: scripts, slides,
exercise sheets (PDF), and photos or scans of handwritten notes. Files go
into the private Storage bucket `uploads`, under the user's own folder.
Text the learner already has (a lesson's script, typed notes) can be added
directly: it is stored as it is, without AI, and counts as read at once.

Adding files has two phases, so many files can be added in one go: everything is
uploaded first, then read in the background while the screen stays usable.
A PDF is cut on the device into parts of four pages before upload (a photo
is one part), because one AI call for a whole chapter runs longer than an
Edge Function may (150 seconds). Each call of the task `read_material`
(model tier 'read') reads the next part into Markdown text with formulas in
LaTeX and appends it to `sources.text`; two files are read at a time.
Reading can be interrupted and continued, and only files read to the end
are used. Handwriting is transcribed faithfully, not corrected. That text, not the file, is what
the rest of the app uses. A study course is created without a plan; the
learner adds material first and then has the plan made from it. Lessons and
practice of a study course are written from that material (see below), so
they follow the lecture's content and notation.

Homework. The learner gives a task (typed, or as a photo) and up to six
photos of their handwritten solution, and chooses "check" or "hint". AI
(task `check_homework`, strong model; `gradeAnswer` in the app) reads the
solution, splits it into the learner's steps and checks each one. A check
returns a verdict (correct, partly, wrong), a score from 0 to 100, a short
summary and how to fix it without writing out the solution. A hint is never
graded and only names the next step. Unreadable photos are reported as such.
The transcription is kept and shown, so a misread line can be noticed.

Photos are scaled to at most 1800 pixels on the longer side before upload.
Uploaded files are sent to the AI provider for reading; nothing else leaves
Supabase.

A lesson is written from the sections of the material that belong to it,
not from all of it. The material's text is cut into sections of at most
4,000 characters at its headings (the cut is deterministic, so a section is
remembered as "section n of source X"). When a lesson is prepared, a small
AI call (task `select_material`) sees one line per section (file, heading,
first words) and chooses up to ten; the choice is stored in
`lessons.material_refs` and reused for the lesson's practice. It is made
again when material was read after it. A course whose material is under
40,000 characters gets all of it without a choice. The plan still reads the
whole material once.

Not built yet: tasks suggested from the material, rendering of LaTeX
formulas (they are shown as text), homework results feeding the knowledge
model, and deleting a course's files when the course is deleted.

## Focus: active decks, priority, exams

Every deck (a course's cards are in its deck) has three study settings,
changed in the "Courses & decks" tab or on the course screen:

- Active or paused. The daily session and the daily goal draw from all
  active decks together. A paused deck keeps its cards and their schedule.
- Priority. Cards of priority decks come first in a session, and a priority
  course is the one the home screen offers to continue.
- Exam date. Until the exam, the deck's cards are scheduled by ts-fsrs with
  a maximum interval that ends the day before the exam, and in the last
  three weeks with a desired retention of 95% instead of 90%. In the last
  week, cards already scheduled for after the exam are brought into the
  session early. This only sets options ts-fsrs offers; there is no
  scheduling of our own (`src/lib/exam.ts`).

One deck can be studied on its own, whether active or paused: from its
course screen ("Flashcards"), from the deck screen, and from the home
screen once the daily goal is reached.

## Daily session

One study block of about 10 to 15 minutes, started from Home
(`src/lib/daily-session.ts`, screen `src/app/(app)/daily.tsx`):

1. Flashcards: today's due cards, at most 15 when a lesson follows (the
   rest stay due for the flashcard review). Recorded like every review
   (`record_review`, scheduled with FSRS).
2. A short page naming the lesson, then the lesson: the next lesson of the
   course worked on last (the first time the whole lesson, later practising
   it), or that course's review stop when one is due. Recorded like the
   lesson on its own screen (`record_quiz_answer`; finishing it completes
   the lesson or review stop).
3. One result page for both.

The lesson is prepared (written by AI the first time) while the flashcards
run. If that fails, the learner can try again or end with the flashcards
done. Without an open lesson, the daily session is today's flashcards;
without due cards, it is the lesson. With neither, Home says so and has no
button. The two parts stay separate sessions because flashcards and lesson
exercises are recorded and scheduled differently.

## Focus: projects

Modelled on goal-and-quest planners: every project and every course in the
Focus tab has a goal, a roadmap to it and a list of concrete activities.

- Plain project. Name, goal (required for new projects), why (optional, one
  or two sentences, shown under the goal) and target date (optional). The
  roadmap is 1 to 7 milestones, in order, each with an optional date. The
  learner ticks a milestone off as reached. Projects from before this
  change keep their name and time and start without goal, milestones and
  activities; their page asks for a goal.
- Course. The goal is the course's goal, the roadmap its stages. A stage
  counts as reached when all its lessons are finished; there is no
  ticking. Activities of a course are the stage's lessons plus the
  learner's own activities outside the app ("Watch one episode with Korean
  subtitles").
- Activity. A title (at most 200 characters), an optional estimate (15 min
  to 8 h) and the time already spent on it with the timer. Each is a box:
  the circle marks it done (and back), the text with › opens it for
  editing, ▶ starts the timer on it. In a project it belongs to a
  milestone, in a course to a stage.
- Timer and activities. Timer time is booked on an activity: the one whose
  ▶ was pressed, or, when the timer is started with Continue, "Work
  by myself" or "Work now", the one picked first from the open activities in roadmap
  order ("Just the project" books it on the project as a whole; without
  open activities the timer starts at once). A milestone with no
  activities yet can be worked on itself: its ▶ "Work on this milestone"
  and its entry in the list book the time on the milestone; once it has
  activities, time goes on those. After Finish it asks "Is … done?" and,
  when that was the last open activity of its milestone (or the time was
  on the milestone itself), "Milestone reached?"; yes ends with confetti.
  A milestone shows the time spent on it and its activities together.
- Project page (tap a card in the Focus tab): goal card, then the roadmap as
  a path. The current milestone (the first not reached) is open and shows
  its activities with "+ Add activity"; the others are folded and open on
  tap; reached ones show a tick. "+ Add milestone" ends the path (at most
  7). Time goal, name and deleting are in the settings
  (⚙ on the page, or holding the card as before).
- Course page: the course's own activities appear in the current stage of
  the path, with "+ Add activity".

- AI suggestions, always a draft: nothing is saved until the learner
  adds it. Each suggestion has a tick box (all ticked at first) and an
  editable title; "Add n" adds the ticked ones in order, "Other
  suggestions" asks again, "Discard" closes the draft. One AI call per
  press (light tier, Edge Function tasks `suggest_roadmap` and
  `suggest_activities`, within the daily AI limit).
  - "✨ Suggest milestones" on a project page with a goal: the milestones
    still missing between the roadmap and the goal (at most the room left
    of 7), from the goal, why, target date and the milestones already
    there.
  - "✨ Suggest activities" under a project's open milestone and under a
    course's current stage: 2 to 4 activities outside the app (not the
    app's lessons or reviews) with an estimate, from the goal, the stage's
    outcome and lessons, and the activities already listed.

- Total-time banner: "⏱ 12 h 30 min in total" under a project's goal and
  under a course's progress card: all time ever spent on it. For a
  project it is the focus timer time; for a course also the answer time
  of its lessons and flashcards, and tapping shows the three parts. Answer
  time runs from showing a question to answering it (reading a lesson's
  explanation is not in it), at most 5 minutes per answer; answers given
  while the timer ran are in the timer's time only.

## Areas of a course

Since 2026-12-29 every course has its own spider chart on its page, "Your
strengths" (it replaced the areas of life). Its axes are the course's areas,
3 to 8 of them: for Korean e.g. everyday vocabulary, particles, past tense,
questions. AI suggests them once the learner presses "Choose areas" (task
`suggest_skills`); the learner renames, removes and adds what matters to
them and saves, and can change them any time ("Edit areas").

Every item of the course belongs to one area. AI sorts them (task
`sort_skills`, up to 100 items per call) when the course page is shown and
some are unsorted: after a new lesson, added words, or changed areas. An
axis shows how well the area's items are known on average (the same
proficiency as in lessons and the Gym), 0 to 100 %; "–" without items.
Without a connection the chart is left out.

## Focus

Since 2027-01-02 the Focus area works like this: the learner sets a time
goal for a course or project, opens the Focus tab, presses Continue on one
of them, and either does a long exercise session or works by themselves.

- Focus tab. Every course and plain project is a coloured card with the time
  studied today and this week against its goal, and "Continue". Those with a
  goal come first. Tapping the card opens its page, holding it (right click
  on a computer) its settings. The Today list that was here until 2027-01-02
  was removed; milestones and activities stay on the project's and course's
  own page.
- Projects. A plain project ("Work", "Thesis") is created in the Focus tab
  with a name and a goal (see "Focus: projects"); it has no lessons or cards
  and does not appear in the Courses tab. It can be renamed and deleted
  (with its time) in its settings. Learning courses are removed in the
  Courses tab.
- Time goal. Per day (15-minute steps) or per week (30-minute steps), or
  none; never both. Set on the course's or project's page ("🎯 45 min a day ·
  Change"), in its settings, or when a project is created. With a weekly
  goal, today's share is what was still open of the week at the start of
  today, divided by the days left (today included). Weeks start on Monday.
  The screens show what was achieved ("Today 40 min of 1 h"), never what is
  still missing.
- What counts. All study time of the course: the timer, long sessions, the
  daily session, lessons, the Gym and flashcards. Answers count with their
  answer time (from showing the question to answering, at most 5 minutes);
  an answer given while the timer or a long session ran is not counted a
  second time (`study_days`).
- Last 7 days. A banner at the top shows the study time of the last 7 days
  (a rolling week, unlike the Monday-to-Sunday goals) and today's; tapping
  it unfolds the trend as a line chart.
- Continue (`continue/[courseId]`). For a course: "Long exercise session"
  with its length, or "Work by myself" (the timer). A project starts the
  timer at once.

### Long exercise session

25, 45 or 60 minutes on one course (`src/lib/long-session.ts` decides what
comes next, `long-session-data.ts` loads it, screen
`long-session/[courseId]`). It runs in rounds of a few minutes:

- flashcards (at most 20 per round), the next lesson or the review stop that
  is due (one new lesson in 25 minutes, at most two in a longer session),
  weak spots (like the Gym, other items each round while there are some),
  conversations from finished lessons, and an earlier lesson practised
  again (the one known least).
- The kind done least often so far comes next, never the same twice in a row
  while there is another.
- After every round comes a short break page: time so far, rounds done, what
  comes next, and "End the session here".
- With less than 5 minutes left the final test comes: 10 questions, first
  about what the session practised. Then the summary with the time, the
  rounds and the course's goal.

Everything is made from what is already written. AI is only asked when the
next lesson is not written yet; it is written during the round before, and
if that fails the session goes on without it. Answers are recorded as
everywhere else. The time is saved as focus time; time away from the app for
more than two minutes does not count, without asking.

### Focus timer

- Timer. "Work by myself" (or Continue on a project) opens a full-screen session that counts up. It keeps
  counting while the learner is away (another tab or app in front, the
  phone on standby): neither browsers nor phones tell standby apart from
  another app, nor which site or app was opened, so nothing like Instagram
  can be detected. Back within two minutes, the time away simply counts;
  after longer, a card asks "You were away 14 min. Were you working?" (yes
  counts it, no leaves it out, no answer counts it; "don't ask again this
  session" counts every later absence). If the app was frozen without
  noticing that it left, a gap of more than 10 seconds between ticks is
  treated the same way. Pause and Finish are buttons; Finish ends with a
  short summary and confetti. Closing the app ends the session; time since
  the last save (at most a minute) is lost. On a computer, another program
  in front of the visible browser window does not count as away. Allowed
  links (sites that kept the old pausing timer running) were removed on
  2026-12-14.
- Celebrations. Every 25 minutes of a session (small), and when today's or
  the week's goal is reached (big, with confetti and sound).

## Language

The app can be shown in English, German, Spanish and Korean; the choice is
in the settings and stored on the device (the device's language is used
until one is chosen). The app's language is sent with every AI request.
A course keeps the language it was planned in (`courses.content_lang`):
everything the AI writes for it (plan, lessons, items, practice,
conversations, tutor, homework) is in that language, except text in the
language being learned, even after the app language is switched. Courses
from before this rule took the language of their latest lesson.
Texts are in `src/lib/i18n/`; `en.ts` is the list of all keys. Every
screen is translated, and so are the app's own error messages (AI calls,
uploads, sign-in) and the weekday names of the statistics. Still in
English: error messages written by the server's AI function (mostly
technical), raw database errors, and the instructions the app sends to the
AI (the AI answers in the course's language anyway).

Voice: study courses are read a little slower than guided courses.
Only the speed changes, never the pitch, which makes natural voices
sound strained.

What is read aloud: explanations (introduction pages) are read; the example of an introduction page only when the learner taps it; translations
of words and of example sentences are not. In a Korean course the text is
cut by its letters, so every stretch of Hangul gets the Korean voice and
everything else the voice of the learner's language, whatever the AI
labelled. Blanks and
grammar marks (`__`, `~`, a leading `-`) are never read. The voice per
language can be chosen on the voices screen.

Voices: the device's own voices (no cost). When the learner has not
picked one, the standard voice of the language is used if the device
has it: Google's KOD (Korean), DEB (German), TPD (English) and EFF
(Spanish), as on Android (`STANDARD_VOICES` in `speech-text.ts`).
Otherwise natural-sounding voices are chosen. They are
listed first and marked: "Enhanced" voices on iOS and Android, and the browser's
online voices on the web (Microsoft's "Natural" voices in Edge,
Google's in Chrome). Browsers announce their online voices a moment
after the page loads, so the list is loaded again when they arrive.
Without a natural voice the screen says where to get one.
Chrome on Android offers websites only one voice per language, the one
set in Android's text-to-speech settings (the app in Expo Go gets all of
the phone's Google voices); there the voices screen says where to change it.
