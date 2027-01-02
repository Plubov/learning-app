# Design

## Style

**Current style: C3 layout with the colours of D1** (chosen by Carlos on 2027-01-02 from the mock-ups in
the Claude artifact "Learning app redesign options",
https://claude.ai/artifact/4kURXabmu51vN5tLjx1pgf, rounds 2, 4 and 5). A
version in one colour plus black was live for a few hours; Carlos found it
too monotone and asked for the colours from before in the new layout. It
replaced D1 "Bold, calmer" (2026-12-15), whose raised buttons, rounded
font, cream page and pastel cards looked like a toy.

- **One strong colour for controls**: green in the default design Original,
  black (light in dark mode) in the eight single-colour designs: main
  buttons, progress bars, "my choice".
- **The design's colour for everything second** (Carlos, 2027-01-02: more
  colour, more buttons, more contrast): second-choice buttons, icon tiles,
  the open tab and the − / + buttons are filled with it (`accent`), small
  panels and chips with a light wash of it (`tintSoft`).
- **Actions are buttons, not text links**: small ones are `Button
  size="mini"`.
- **One block of colour per screen**, for what matters most: the daily
  session, the study time, a course's progress, the question. Its colour is
  the learner's choice (see "Designs").
- **Big numbers and words**: "13 min", "50 %", the Korean word of a question.
- **Lists with thin lines** instead of cards where possible; cards have a
  thin line instead of a shadow.
- **Colours with a meaning, the same in every design**: flashcards and
  reviews violet, today's goal orange, the streak warning warm orange, each
  course and project its own pastel (`courseColorOf`, from its id), icon
  tiles by what they stand for (`ICON_TONES`, `icon-tile.tsx`), numbers on
  Stats (reviews in the button colour, new words violet, memory and coming
  up blue, time and learning warm, known green). Right is green, wrong red, in lessons and on flashcards (a typed card
  turns from violet to green or red, `answerHero`); the rating buttons are red, orange,
  green and blue from Again to Easy (`RATING_TONES`).
  Rewards (rubies, flame, medals) are the most colourful.

## Where the values live

All of them are in `src/constants/theme.ts`. Screens never name a colour
or font themselves; they read `useTheme()` and the constants there.

| Value | In the code | Note |
|---|---|---|
| Same in every design | `Colors.light`, `Colors.dark` | text, page, buttons, lines, right and wrong, the menu bar |
| From the design | `DESIGNS`, `designColors()` | `hero` (the block), `onHero`, `heroMuted`, `heroButton`, `heroChart`, `accent` (the bright colour in both modes), `onAccent`, `tintSoft`, `backgroundSelected` (empty part of bars) |
| Font | `FontFamily` | Geist Regular / Medium / SemiBold for weights up to 400 / 500 / 600+; headings and buttons are SemiBold, very large numbers Medium; Korean letters fall back to the system font; from size 24 letters are set 3 % tighter (`ThemedText`) |
| Radius | `Radius` | control 14, button 28 (fully round), card 20, sheet 30 (blocks of colour) |
| Line around cards | `cardLine()` | a shadow without blur, so it takes no room |

The test `src/constants/__tests__/theme-test.ts` checks that every text
colour has a contrast of at least 4.5:1 on what it stands on, and everyday
text (also the secondary one) and button text at least 7:1, in all designs,
light and dark.

## Designs

Settings → Appearance: "like the device", light or dark, and one of nine
designs, each shown as a small screen: **Original** (the default: green
buttons, a deep green block, a vanilla page with white cards, a white menu
bar; its own values in `light` and `dark` of its entry), Lime, Sage, Stone,
Sky, Lilac, Rose, Sun, Coral. A design changes the block of colour and the
`accent` and its washes; black, white, green and red stay. Lime, Sun and Coral keep their
bright block in dark mode (with a black button on it); the others have a
dark one. The choice is stored on the device only
(`src/lib/appearance.tsx`), so phone and computer can differ. A new design
is one more entry in `DESIGNS` plus its name in the four languages.

## Building blocks

- `ScreenTop`: the top of a tab: title, something small on the right, the
  settings button; `filled` makes it the screen's block of colour. Given to
  `Screen` as `top`.
- `HeroTone`: gives the blocks inside it other colours than the design's (a
  course's pastel with `courseHero(id)`, flashcards with `flashcardHero`).
- `HeroBlock`, `BigNumber`: a block of colour inside a page, a large number
  with its unit. `Button onHero`, `ProgressBar onHero` for what stands on it.
- `PromptBlock`: the question of an exercise in its block; the shorter the
  text, the larger. Four short answers stand two by two, longer ones below
  each other (`ChoiceExercise`).
- `ListRows`: children with a thin line between them.
- `Button`: main (black), `variant="secondary"` (the design's colour), `tone="danger"`
  (red, deleting) or `"flashcards"` (violet), `arrow` for the button that leads on, `size="small"` or `"mini"`.
- `ChoiceChips`: one of a few.

## Rules kept from the learning screens

- "Selected" and "correct" must never look alike: a selected answer is
  filled with the button colour; a right one is light green with a green edge with a
  tick, a wrong one red with a cross.
- Dark mode has its own values for every key.

## Checking a change

`npx expo start`, press `w`, open `/dev-preview` in the browser: the
session parts with sample data, no sign-in needed. The page only exists in
development; the published website sends it to the start page.

## Courses

The Courses tab shows the courses as a horizontal carousel
(`src/components/course-carousel.tsx`): blocks of colour with the progress in
big numbers, the next lesson and its button, 86 % of the width so the
neighbours peek in, a little smaller and paler. Dots below show where you are
and can be tapped (a mouse cannot drag a horizontal list); on the web the list
settles on the nearest slide after scrolling, since the web ignores
`snapToInterval`.

## Icons

`src/components/app-icon.tsx`, `<AppIcon name="lesson" size={24} />`: thin
line icons on a 24 × 24 grid in the colour of the text beside them or, on
an `IconTile`, in the colour of what they stand for, for
everything in the app. Rewards use `RewardIcon` (`reward-icon.tsx`): ruby,
flame, medal and star in colour ("soft gradient", `ICON_COLORS`, from
`docs/design/icon-shapes.html`). No emoji in the app's own texts.

## 7-day trends

`TrendChart` (`src/components/trend-chart.tsx`) draws the last 7 days as a
soft curved line in `tint` with a fading fill, a dot per day (today's
larger, with its value), weekday names and an optional dashed goal line.
`UnfoldCard` shows it below a row when tapped. Used by today's goal on Home
(`GoalRow`, rubies). The Focus tab shows its 7 days as plain bars in its
block of colour.

## Tab bar

A floating pill (white in Original, black in the other designs) above the bottom edge
(`src/components/floating-tab-bar.tsx`), drawn over every signed-in screen,
not only the four tabs. The open tab is a pill in the design's colour with its icon and name;
the others are icons only (screen readers still read their names). On a
screen opened from a tab that tab stays open; on Settings none is.
While swiping, the pill slides and the names fold in and out with the pages
(`TabPositionBridge` passes on the pager's position), so the bar does not wait
for the address, which changes only once the page has come to rest.

The bar is drawn by the signed-in layout (`(app)/_layout.tsx`); tapping a tab
on a screen opened from one closes that screen and opens the tab. It is
hidden during sessions (`SessionLayout` and the flashcard review call
`useHideTabBar()`) and while the phone's keyboard is open. Pages run on
underneath it; `Screen` adds room at the end of every page (`TabBarSpace`).

A part of a tab that scrolls sideways itself (the course carousel) takes the
props from `useHoldTabSwipe()` (`src/components/swipe-lock.tsx`): while a
finger is on it, swiping between tabs is off, so only that part moves.

## Motion

Pages are elastic at their ends: pulled past the bottom, or past the side on
the first and last tab, a page stretches up to 12 % and settles back. On the
web `src/lib/elastic.ts` does this; in the installed app the phone does. The
top is left to the browser (pull to refresh).

All timings and curves live in `src/constants/motion.ts`: press 110 ms,
release 160 ms, small changes 180 ms, entrances 280 ms, exits 200 ms,
progress bars 400 ms, with a strong ease-out (`0.23, 1, 0.32, 1`). Nothing
uses an ease-in, except falling confetti (gravity).

- Everything tappable is a `PressScale` (`src/components/press-scale.tsx`):
  it shrinks to 97 % (small round controls 92 %) and dims a little the
  moment the finger goes down, then settles back. It runs as a Reanimated
  CSS transition on the UI thread.
- New pages of a session swing in from the right in 3D (36 px, turned
  22° away, 280 ms; `Appear`); right answers pop, wrong ones shake
  (`usePop`, `useShake` in `session/motion.tsx`).
- 3D on purpose (Carlos, 2026-12-19: rewards should be eccentric, with
  things flying in and out): the keyframes live in
  `src/components/session/flair.ts` (perspective first, then tilts, flips
  and spins). What plays after every answer stays under 400 ms and never
  blocks a tap; the long, big ones are for rare moments.
- Things grow from 85 to 90 %, never from nothing.
- "Reduce motion" in the phone's settings is respected: no movement,
  bouncing or confetti, only fades.

Word tiles: while one is dragged over the sentence, the words of the
finger's row move 10 px apart at the place it would drop: those before it
left, those after it right, so none overlap (`Nudge` in `build-exercise.tsx`,
`nudgeFor` in `tile-order.ts`), `Duration.small` with ease-out, on the UI
thread; not with reduced motion. Try it on `/dev-preview` → "Sample word
tiles".

Rewards (`src/components/session/rewards.tsx`, Reanimated CSS animations,
so nothing re-renders per frame except the counting numbers):

- Feedback after an answer: a right answer's panel swings up hinged at its
  bottom edge with a little overshoot (380 ms), a wrong one only tilts in
  (260 ms).
- Points: when they go up, the ruby jumps and spins once (480 ms), five
  small rubies spray out of it spinning in 3D (560 ms), and "+N" flips up
  out of it, grows and tumbles away upwards (950 ms). A lucky gain flips the
  ruby over twice (`rubyFlip`, 900 ms) with a shower of twelve.
- Rubies everywhere are 3D (Carlos, 2026-12-20: "all 3D and more
  exciting"; `session/ruby-3d.tsx`): `RubyBurst` sprays small rubies out of
  a point, each flying off in its own direction while spinning in depth;
  `Ruby3D` flips the ruby over twice when it appears and when its total
  goes up. A reward over the screen
  (`GoalCelebration`: a collected challenge, the focus timer) tumbles in,
  drops its icon in spinning, bursts into two rings of rubies, then tips
  back and flies away (2.6 s, tap to skip). Achievements' ruby reward bursts
  too when it lands.
- Course progress at the end of a lesson (`CourseStepBar`): the course's bar
  (0 to 100 %) shows where it stood, fills to the new value (1.1 s,
  ease-out), "+N %" flies up and the number turns over. A lesson done before
  does not move it.
- The daily goal is a page of its own between the last exercise and the
  result (`GoalTransition`): it swings in like a turned page, the flame
  drops in spinning, and it flies out to the left (2.6 s, tap to skip).
- Combo ("N in a row", from 2): turns over like a scoreboard card each time
  it grows (340 ms), spins a full turn with a jump at 3, 5 and 10 (650 ms),
  and gets stronger by level: green text, then with the
  flame in the warm colour (3), a soft warm pill (5), a filled warm pill
  (10). A wrong answer only fades it out: rewards never punish.
- End of a session (`ResultSummary`): the medal or star drops in from
  above spinning twice (950 ms), then floats and turns gently back and forth;
  the title (420 ms) and line (540 ms) swing up, then the number cards fly
  in one by one (from 700 ms, 160 ms apart; from the left, tumbling up from
  below, from the right), each counting up from 0 with ease-out and
  swelling once when it arrives. Confetti is shot up from both bottom
  corners and the middle and flutters down turning over in 3D (60 pieces,
  2.6 s). Numbers use tabular figures so they do
  not jitter while counting.
- Reduce motion: nothing moves or swells; things fade, and numbers show
  their value at once.

Try them on `/dev-preview` → "Sample rewards (combo, points)", "Sample
ruby reward" (with the course bar below it) and "Sample daily goal page";
the end screen is near the bottom of the preview page.

Engagement on purpose (Carlos, 2026-12-17: the app should pull learners
back as strongly as possible, as long as it is towards learning):

- Endowed progress: a session's bar starts a little filled
  (`endowedProgress`), and reaches 100 % only at the end.
- Variable rewards: about one right answer in eight is lucky and earns its
  rubies twice (decided by the database). A gold star with "Lucky ×2!"
  flies in beside the rubies spinning like a tossed coin and spins away
  (2 s), with a larger gold "+N".
- The streak flame tells at a glance whether today is done (`StreakIcon`,
  `streakLook` in `streak.ts`): an outline until today's goal is met, then
  filled and flickering; a snowflake while a streak freeze holds the streak.
- Loss aversion: while the streak is running and today's goal is not met,
  Home shows a soft banner with a flickering flame ("Your 12-day streak
  ends tonight", rubies and hours left). Streak freezes soften it (earned,
  never bought), and a weekly streak is the gentler option.
- Achievements: the card tumbles in, the medal drops in spinning twice in
  3D and keeps floating, with two rings of light and confetti, then the
  ruby reward is tossed in like a coin (`AchievementOverlay`, 3.8 s, tap
  to skip);
  Stats lists them all with progress (`AchievementGrid`).

## Design panel (development only)

In Settings and on `/dev-preview`, only while running `npx expo start`:
corner radii and the main colours can be changed
while the app runs. The values stay on the device (`design_overrides`) and
never reach the published app. "Send values" shares the changed ones as
text; paste it into the Claude app to have them written into `theme.ts`.
Live are the shared parts (buttons, answer cards, word tiles, white cards,
feedback panel, result boxes) and every colour; screens with their own
corner radius follow once the value is in the theme.

## Figma files

"Learning App – Design" (file key `HuVQXwMt8pMvkzxnF9kztL`) and "Learning app –
style directions" (`sk64EMZncnaZyL5k7GtaNs`) in Carlos's Figma account show the
earlier styles and were not updated to C3. The current mock-ups are in the
Claude artifact named above; `theme.ts` is the source of truth.

## App icon

A round wolf medallion (Carlos, 2026-12-20; it replaced the owl): a
geometric wolf head with gold eyes and muzzle on a dark disc with a gold
ring, in the icon palette: dark `#0a191e`, green `#4a9878`, gold `#d8b65c`
(only for the icon and splash screen, not the app's theme). The Android
foreground layer is the medallion at 62 % in the middle (the launcher cuts
the edges); the monochrome layer is the head alone, with ears, eyes and
nose cut out. The
drawing is `assets/images/icon-source.svg`; the PNGs in `assets/images/`
(app icon, Android adaptive layers and monochrome, splash, favicon) and in
`public/` (home-screen icon of the website: `apple-touch-icon.png` for
iPhones, `manifest.json` with `icon-192.png` and `icon-512.png` for
Android) are made from it. `public/index.html` is the website's page
template (made with `npx expo customize public/index.html`); it links the
home-screen icons.
