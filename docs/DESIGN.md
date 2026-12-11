# Design

## Source

The look follows the Figma community template "Todo List App"
(copy in Carlos's Figma drafts, file key `7dgZSdSfRBxH2gR8npyDx6`).
Only its design values are used: colours, font, corner radius, the corner
circles. Its illustrations and photos are not part of the app.

## Where the values live

All of them are in `src/constants/theme.ts`. Screens never name a colour
or font themselves; they read `useTheme()` and the constants there, so a
change in that file changes every screen.

| Value | Template | App | Note |
|---|---|---|---|
| Background | `#EDEDED` | `background` `#EDEDED` | |
| Cards, fields | white | `backgroundElement` `#FFFFFF` | |
| Main green | `#55847A` | `tint` `#467268` | darker, so white button text and green links reach 4.5:1 contrast |
| Large green areas | `#55847A` | `hero` `#4D7A70` | darker for small white text; circles use it see-through |
| Text | black, 74 % / 62 % black | `text` `#000000`, `textSecondary` `#5A5A5A` | |
| Font | Poppins Medium / SemiBold | Poppins 400 / 500 / 600 / 700 | `@expo-google-fonts/poppins`; Korean letters fall back to the system font |
| Field radius | 11 | `Radius.control` 11 | |
| Card radius | 30 | `Radius.sheet` 30, `Radius.card` 20 | 20 for answer cards, 30 for large panels |
| Buttons | square | `Radius.button` 11 | set to 0 for the template's square buttons |
| Card shadow | `0 4 4 #00000040` | `CardShadow`, softer | |
| Decoration | two see-through circles top left | `CornerCircles` (`src/components/decoration.tsx`) | |

## Rules kept from the learning screens

- "Selected" and "correct" must never look alike: a selected answer has a
  dark neutral edge, a right one is green (`success`), a wrong one red.
- Flashcards stay violet (`flashcards`), muted to fit the palette.
- Dark mode has its own values for every key.

## Checking a change

`npx expo start`, press `w`, open `/dev-preview` in the browser: the
session parts with sample data, no sign-in needed. The page only exists in
development; the published website sends it to the start page.
