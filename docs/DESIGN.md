# Design

## Sources

**Current style: D1 "Bold, calmer"** (chosen by Carlos on 2026-12-15 from
the mock-ups A, B, C, D1, D2 in the Figma file "Learning app – style
directions", file key `sk64EMZncnaZyL5k7GtaNs`): a fresh green, the
rounded font Nunito, white cards on a soft shadow, buttons and the big
green cards with a darker raised edge instead of a glow, a filled green
highlight on the open tab, an orange goal bar, and fainter background
patches. Layout and components stay as they were; the values in the table
below changed.

The first look came from two Figma community templates, copies in Carlos's
Figma drafts:

- **Colours and font:** "Todo List App" (file key `7dgZSdSfRBxH2gR8npyDx6`):
  sage green, Poppins.
- **Layout:** "Task management & to-do list app" (file key
  `dZA5R6V34LElj9isDf9wLO`): soft colour patches behind the page,
  borderless white cards on a wide soft shadow, small coloured icon tiles
  in front of rows, a filled header card, big buttons with a coloured
  glow, a soft tab bar with rounded corners. Its purple, pink, orange and
  blue are replaced by the sage colours; its font (Lexend Deca) is not used.

Only design values are taken over; the templates' illustrations, photos and
icons are not part of the app.

## Where the values live

All of them are in `src/constants/theme.ts`. Screens never name a colour
or font themselves; they read `useTheme()` and the constants there, so a
change in that file changes every screen.

| Value | Template | App | Note |
|---|---|---|---|
| Background | `#EDEDED` / white with colour patches | `background` `#F6F8F7` + `AppBackground` | sage patches drawn with react-native-svg |
| Cards, fields | white | `backgroundElement` `#FFFFFF` | |
| Main green | `#55847A` | `tint` `#1B7A52` (dark mode `#5FD3A0`) | D1's `#2A9A6C` made deeper, so white button text (5.3:1) and green text on `tintSoft` (4.6:1) stay readable |
| Large green areas | `#55847A` | `hero` `#1E8458`, both modes | a little brighter than `tint`; white text 4.7:1; circles use it see-through |
| Text | black, 74 % / 62 % black | `text` `#000000`, `textSecondary` `#5A5A5A` | |
| Font | Poppins Medium / SemiBold | Nunito Medium / SemiBold / ExtraBold / Black for weights 400 / 500 / 600–700 / 800+ | `@expo-google-fonts/nunito`, one step heavier than the weight names (style D1, chosen 2026-12-15); Korean letters fall back to the system font |
| Field, chip radius | 11 / 10 | `Radius.control` 14 | |
| Card radius | 15 | `Radius.card` 20 | answer cards, rows, stat boxes |
| Large card radius | 24 | `Radius.sheet` 24 | header card, feedback panel |
| Buttons | radius 14, 52 high, glow | `Radius.button` 16, `raised()` | a 4 px darker edge below (a shadow, so heights do not change); secondary buttons in a deeper soft green; text 17 ExtraBold; 0 gives square buttons |
| Card shadow | `0 4 32 #0000000a` | `CardShadow` `0 6 18` green-grey at 7 % plus `0 1 2` | a bit stronger, so white cards stay visible on the light page; every `backgroundElement` view gets it |
| Icon tiles | 34 px, radius 9, soft colour | `IconTile` | |

## Rules kept from the learning screens

- "Selected" and "correct" must never look alike: a selected answer or
  word tile is filled with `tint` (white text); a right one is light with a
  green (`success`) edge and a tick, a wrong one light with a red edge and
  a cross.
- Flashcards stay violet (`flashcards`), muted to fit the palette.
- Dark mode has its own values for every key.

## Checking a change

`npx expo start`, press `w`, open `/dev-preview` in the browser: the
session parts with sample data, no sign-in needed. The page only exists in
development; the published website sends it to the start page.

## Light, dark and background colour

Settings → Appearance: "like the device", light or dark, and for light mode
one of seven pastel backgrounds (`PASTELS` in `theme.ts`: sage, mint, sky,
lavender, rose, peach, vanilla). Each pastel is a pale page colour plus a
stronger colour for the soft patches; buttons and links stay sage green in
all of them, and green text stays above 4.5:1 contrast on each. The choice
is stored on the device only (`src/lib/appearance.tsx`), so phone and
computer can differ. `useTheme()` returns the colours for the current choice.

The default is "like the device", with Vanilla in light mode. Dark mode has
its own choice of six backgrounds (`DARK_TONES` in `theme.ts`: forest,
midnight, plum, cocoa, slate, black; default forest, which is `Colors.dark`).
A tone sets the page, card, selected, border and patch colours; text and
the green buttons stay the same. Both rows are shown in Settings; the row
for the mode not in use is dimmed but can still be chosen.

## Course and project cards

Courses (Courses tab, as slides) and courses and projects (Focus tab)
are bright cards (`src/components/color-card.tsx`): one of six pastels
(`CARD_COLORS` in `theme.ts`, chosen from the id with `cardColorOf`, so a
card keeps its colour), a line doodle in the colour's deeper shade at the
top right, dark ink text (`CardInk`, at least 4.5:1 on every pastel,
checked by a test), white chips, an ink progress line and a round dark ▶
at the bottom right. The pastels are the same in dark mode, where they
stand out against the dark page.

## Home's daily session and the course slides

Home's main tile (`src/components/daily-tile.tsx`) is a `hero` card with
a raised edge: "Daily session", the estimated minutes in big letters, see-through
white chips (`HeroChip`) for the flashcards and the lesson, and a wide
Start button. The flashcards are a smaller row below with a compact violet
button (`Button` with `size="small"`; a secondary button takes its tone's
soft colour).

The Courses tab shows the courses as a horizontal carousel
(`src/components/course-carousel.tsx`): big coloured slides (`ColorCard`
with `CardText` label and headline and a wide dark `CardButton`), 86 % of
the width so the neighbours peek in. Slides away from the middle are
smaller, paler and tilted, and turn upright as they come in (driven by the
scroll position). Dots below show where you are and can be tapped (a mouse
cannot drag a horizontal list); on the web the list settles on the nearest
slide after scrolling, since the web ignores `snapToInterval`.

## Icons

The app's own things have drawn icons instead of emoji
(`src/components/app-icon.tsx`, `<AppIcon name="ruby" size={24} />`):
ruby, streak, cards, lesson, daily, goal, challenge, focus, stats, shop,
review, star (and starOutline), check, pause, wave. They use the "soft gradient" style chosen in
`docs/design/icon-shapes.html` (set C, with the flashcards of set A):
simple shapes with a gentle light-to-deeper gradient, a shaded half or
deeper details, and a faint shadow below (a shifted copy, stronger in dark
mode). Their colours are `ICON_COLORS` in `theme.ts`, the same in both
modes. `IconTile` takes `icon` for one of them, or `label` for a letter,
a sign or an emoji where no icon fits. The tab bar keeps its thin outline
icons; feedback marks (✓, ✕), the speaker and other emoji stay as they are.
`Button` takes `icon` to show one in front of its title.
With `background="icon"` an `IconTile` takes a see-through shade of its
icon's own colour (the Today card: blue for a lesson, sage for an
activity). Titles use an icon where one fits (Today: `daily`, the project
goal: `goal`); emoji stay where none does (✨ for AI suggestions, 🎉, 💼).

Numbers on the Stats tab are coloured by meaning and use tabular figures
(`fontVariant: ['tabular-nums']`), so they line up: reviews `tint`, new
words `flashcards`, remembered and coming up `info` (blue), time studied
and words still learning `warm` (orange-brown), known words `success`.
`info` and `warm` exist only for such accents.

## 7-day trends

`TrendChart` (`src/components/trend-chart.tsx`) draws the last 7 days as a
soft curved line in `tint` with a fading fill, a dot per day (today's
larger, with its value), weekday names and an optional dashed goal line.
`UnfoldCard` shows it below a banner when tapped. Used by the goal bar
(rubies) and the Focus tab (focus time).

## Header above the tabs

An outline gear (the `settings` line icon in `tab-icon.tsx`, in
`textSecondary`), the tab's title (20, ExtraBold) and today's goal bar:
`ProgressBar` with `kind="goal"`, 10 high and orange (`GoalColor`, like
the streak flame). Other progress bars stay thin and green.

## Tab bar

A floating pill above the bottom edge (`src/components/floating-tab-bar.tsx`),
drawn over every signed-in screen, not only the four tabs. It holds the four
tab icons, without labels. A filled round highlight (`tint`) marks the open
tab. While swiping between tabs it slides with the finger, and each icon fades
to `onTint` as its page comes in; the header title above the tabs fades the same
way. On a screen opened from a tab the highlight stays on that tab; on
Settings none is highlighted. Card colour, no border, the card shadow,
fully rounded ends, at most 440 wide; thin outline icons
(`src/components/tab-icon.tsx`, react-native-svg). Screen readers still read
the tab names.

The bar is drawn by the signed-in layout (`(app)/_layout.tsx`), so it stays
on every screen opened from a tab; tapping a tab there closes those screens
and opens the tab. It is hidden during sessions (`SessionLayout` and the
flashcard review call `useHideTabBar()`) and while the phone's keyboard is
open. Pages run on underneath it; `Screen` adds room at the end of every
page (`TabBarSpace`), so the last card can be scrolled above it. The swipe
position reaches the bar through `TabPositionBridge`, put into the tab
navigator's otherwise hidden `tabBar`.

A part of a tab that scrolls sideways itself (the course carousel) takes the
props from `useHoldTabSwipe()` (`src/components/swipe-lock.tsx`): while a
finger is on it, swiping between tabs is off, so only that part moves.

## Motion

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
  goes up (Home's ruby count, the goal bar). A reward over the screen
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
- The streak flame tells at a glance whether today is done
  (`StreakIcon`, `streakLook` in `streak.ts`; Carlos, 2026-12-20): an empty
  dashed outline (and a grey number) until today's goal is met, then it
  lights up in full colour, flickering in 3D with a breathing warm glow
  (number in orange); while a streak freeze holds the streak (yesterday
  frozen, today not done) it is an icy flame that shimmers (number in ice
  blue). 36 on Home, 22 in the goal bar.
- Loss aversion: while the streak is running and today's goal is not met,
  Home shows a warm banner with a flickering flame ("Your 12-day streak
  ends tonight", rubies and hours left). Streak freezes soften it (earned,
  never bought), and a weekly streak is the gentler option.
- Achievements: the card tumbles in, the medal drops in spinning twice in
  3D and keeps floating, with two rings of light and confetti, then the
  ruby reward is tossed in like a coin (`AchievementOverlay`, 3.8 s, tap
  to skip);
  Stats lists them all with progress (`AchievementGrid`).

## Design panel (development only)

In Settings and on `/dev-preview`, only while running `npx expo start`:
corner radii, card shadow strength and the main colours can be changed
while the app runs. The values stay on the device (`design_overrides`) and
never reach the published app. "Send values" shares the changed ones as
text; paste it into the Claude app to have them written into `theme.ts`.
Live are the shared parts (buttons, answer cards, word tiles, white cards,
feedback panel, result boxes) and every colour; screens with their own
corner radius follow once the value is in the theme.

## Figma file

"Learning App – Design":
https://www.figma.com/design/HuVQXwMt8pMvkzxnF9kztL (Carlos's Figma
account, Starter plan). It holds a copy of the theme, so changes can be
tried out visually. **`theme.ts` is still the source of truth:** Figma
does not change the app on its own. When something in Figma looks right,
tell Claude (with the node link: right click → Copy link to selection); it
reads the file and writes the change into the code.

Pages (the Starter plan allows only three):

- **Foundations**: the components, each bound to the variables below.
  `Button` (Primary, Secondary, Flashcards, Success, Danger), `OptionCard`
  (Idle, Selected, Correct, Wrong, Done; text properties Label and
  Marker), `WordTile`, `IconTile`, `ListRow`, `FeedbackPanel`
  (Correct, Wrong).
- **Screens**: Home, Question, Feedback (wrong), Result, 390×844, built from
  instances of those components. Change a component on Foundations and
  every screen follows.
- **References**: both templates and screenshots of the app; drop new ideas
  here.

Names match the code, so a Figma value maps to one line in `theme.ts`:

| Figma | Code |
| --- | --- |
| Variable `color/<key>` (collection "Color") | `Colors.light.<key>` |
| Variable `dark/<key>` (collection "Color (dark)") | `Colors.dark.<key>` |
| Variable `pastel/<name>/background`, `…/accent` | `PASTELS.<name>` (`butter` is shown as "Vanilla") |
| Variable `radius/<key>` | `Radius.<key>` |
| Variable `spacing/<key>` | `Spacing.<key>` |
| Text style `text/<type>` | `ThemedText type="<type>"` (`text/prompt`: the question text in `exercises.tsx`) |
| Effect style `shadow/card` | `cardShadow()` (strength = `DEFAULT_SHADOW`) |
| Effect style `shadow/glow` | `raised()` (the Figma library still has the old glow and sage values; the D1 mock-ups are in the style-directions file) |
| Component `Button`, `OptionCard`, … | `components/button.tsx`, `components/session/option-card.tsx`, … |

Limits of the free plan: a variable collection has only one mode, so dark
mode is a second collection instead of a "Dark" mode you can switch the
screens to; Code Connect (linking components to code inside Figma) needs a
paid plan. With the student plan (Education, free) both work; the file can
then be moved there or rebuilt from `theme.ts`.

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
