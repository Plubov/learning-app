/**
 * The app's colours, for light and dark mode. Every screen reads its colours
 * from here, so changing a value here changes it everywhere.
 *
 * Design language: style "D1" (chosen 2026-12-15, mock-ups in the Figma
 * file "Learning app – style directions"): a fresh green, the rounded
 * font Nunito, white cards on a soft shadow, buttons and the big green
 * cards with a darker raised edge (`raised()`). See docs/DESIGN.md.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    // A very dark green instead of black: softer, still 15:1 on white.
    text: '#1D2925',
    // Near white with a breath of green; AppBackground adds soft patches.
    background: '#F3F8F5',
    // Colour of the soft patches AppBackground draws on the page.
    backgroundAccent: '#2FBF86',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E2EBE6',
    textSecondary: '#5C6B66',
    // Fresh green, deep enough that white button text (5.3:1) and green
    // text on tintSoft (4.6:1) stay easy to read.
    tint: '#1B7A52',
    tintSoft: '#E2F4EB',
    // The big green cards (daily session, course and lesson headers): a
    // little brighter than tint, white text on it still 4.7:1.
    hero: '#1E8458',
    // Text on hero areas.
    onHero: '#FFFFFF',
    // Text and icons on top of tint, hero, success, danger and flashcards.
    onTint: '#FFFFFF',
    danger: '#B83A33',
    dangerSoft: '#F8E3E1',
    success: '#2B7F4A',
    successSoft: '#E3F2E7',
    // Flashcards are colour coded violet wherever they are offered.
    flashcards: '#6B4F9E',
    flashcardsSoft: '#ECE6F4',
    // Two more colours for numbers and small accents (statistics): blue
    // and a warm orange-brown, both at least 4.8:1 on white.
    info: '#1F6F94',
    warm: '#B4570F',
    border: '#E3EBE7',
  },
  dark: {
    text: '#F2F2F2',
    background: '#131716',
    backgroundAccent: '#355E55',
    backgroundElement: '#222826',
    backgroundSelected: '#2C3532',
    textSecondary: '#A7B0AC',
    tint: '#5FD3A0',
    tintSoft: '#1C3A2E',
    // The same green cards as in light mode, white text on them.
    hero: '#1E8458',
    onHero: '#FFFFFF',
    onTint: '#0F1412',
    danger: '#F07A73',
    dangerSoft: '#3B1F1D',
    success: '#6FC28F',
    successSoft: '#18301F',
    flashcards: '#B9A2E0',
    flashcardsSoft: '#2A2238',
    info: '#7CC6EA',
    warm: '#F2A65A',
    border: '#3A4240',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export type ColorScheme = 'light' | 'dark';
/** Light, dark, or whatever the device is set to. */
export type AppearanceMode = 'system' | ColorScheme;

/**
 * Background colours the learner can choose for light mode (Settings →
 * Appearance). Each has a pale page colour and a stronger colour for the
 * soft patches on it. Buttons and links stay sage green in every one.
 */
export const PASTELS = {
  sage: { background: '#F3F8F5', accent: '#2FBF86' },
  mint: { background: '#EFF8F2', accent: '#6DBB92' },
  sky: { background: '#EFF5FB', accent: '#7FAEDB' },
  lavender: { background: '#F4F1FB', accent: '#A898D9' },
  rose: { background: '#FCF0F3', accent: '#E39AB0' },
  peach: { background: '#FDF2EA', accent: '#EFA985' },
  butter: { background: '#FCF8E8', accent: '#E2C866' },
} as const;

export type Pastel = keyof typeof PASTELS;
export const PASTEL_NAMES = Object.keys(PASTELS) as Pastel[];
/** Light mode's background until the learner picks another ("Vanilla"). */
export const DEFAULT_PASTEL: Pastel = 'butter';

/**
 * Background colours the learner can choose for dark mode. Each tints the
 * page, the cards (element), a selected row and the borders in one hue, and
 * has a colour for the soft patches; text, buttons and links stay as in
 * Colors.dark, and all keep their contrast on these.
 */
export const DARK_TONES = {
  forest: { background: '#131716', element: '#222826', selected: '#2C3532', border: '#3A4240', accent: '#355E55' },
  midnight: { background: '#111522', element: '#1D2333', selected: '#272F44', border: '#343D55', accent: '#3A4F86' },
  plum: { background: '#18131D', element: '#251E2D', selected: '#30273A', border: '#3E3449', accent: '#5E4785' },
  cocoa: { background: '#19140F', element: '#27201A', selected: '#322A22', border: '#42382F', accent: '#7A5A3A' },
  slate: { background: '#141618', element: '#22252A', selected: '#2C3036', border: '#3A3F46', accent: '#4F5B6B' },
  black: { background: '#000000', element: '#141414', selected: '#1E1E1E', border: '#2A2A2A', accent: '#2E3B37' },
} as const;

export type DarkTone = keyof typeof DARK_TONES;
export const DARK_TONE_NAMES = Object.keys(DARK_TONES) as DarkTone[];
export const DEFAULT_DARK_TONE: DarkTone = 'forest';

/**
 * Colours of the course and project cards (Courses and Focus tabs): bright
 * pastels with dark ink, the same in light and dark mode (they stand out on
 * the dark backgrounds too). `deep` draws the doodle on the card. Which
 * colour a card gets follows from its id (cardColorOf), so it stays the same.
 */
export const CARD_COLORS = {
  pink: { fill: '#F8C8E4', deep: '#E77FBF' },
  mint: { fill: '#A3E8CD', deep: '#3FBF8E' },
  sky: { fill: '#B7E3F5', deep: '#4FAFD9' },
  lilac: { fill: '#D9CFF7', deep: '#8F7BDB' },
  peach: { fill: '#FBD5B8', deep: '#EE9158' },
  lemon: { fill: '#F3E6A4', deep: '#D2B12C' },
} as const;

export type CardColor = keyof typeof CARD_COLORS;
export const CARD_COLOR_NAMES = Object.keys(CARD_COLORS) as CardColor[];

/**
 * Colours of the app's icons (`src/components/app-icon.tsx`, the "soft
 * gradient" style): `fill` is the light top of the gradient, `vivid` the
 * colour it runs into, `deep` the shaded parts and details. The same in
 * light and dark mode.
 */
export const ICON_COLORS = {
  ruby: { fill: '#F6A3B7', vivid: '#E23A62', deep: '#B5244B' },
  streak: { fill: '#FBC9A4', vivid: '#F07A2E', deep: '#C2561F' },
  freeze: { fill: '#CDEBFA', vivid: '#5BB8E8', deep: '#2A7DA8' },
  /** The streak flame frozen: kept by a streak freeze, today not done yet. */
  streakIce: { fill: '#E4F6FF', vivid: '#7CCBF0', deep: '#2A7DA8' },
  cards: { fill: '#D9CFF7', vivid: '#8C74E0', deep: '#5B47A8' },
  lesson: { fill: '#B7E3F5', vivid: '#3AA5D6', deep: '#1F6F94' },
  daily: { fill: '#F6E7A6', vivid: '#F2C230', deep: '#9A7A12' },
  goal: { fill: '#A3E8CD', vivid: '#2FBF86', deep: '#1E7A58' },
  challenge: { fill: '#F6E2A0', vivid: '#F2B92E', deep: '#8A6A0A' },
  focus: { fill: '#C7E3DA', vivid: '#55847A', deep: '#355E55' },
  stats: { fill: '#B7E3F5', vivid: '#3AA5D6', deep: '#1F6F94' },
  shop: { fill: '#F8C8E4', vivid: '#E05BB0', deep: '#A32D78' },
  review: { fill: '#D9CFF7', vivid: '#8C74E0', deep: '#5B47A8' },
  star: { fill: '#FBE7A1', vivid: '#F5C22E', deep: '#A87F0C' },
  starOutline: { fill: '#FBE7A1', vivid: '#F5C22E', deep: '#A87F0C' },
  check: { fill: '#A3E8CD', vivid: '#2FBF86', deep: '#1E7A58' },
  pause: { fill: '#D5DCE3', vivid: '#8A9BAD', deep: '#4E5D6C' },
  wave: { fill: '#FCD9B6', vivid: '#F2A65A', deep: '#B8682A' },
} as const;

/** Mixes two "#rrggbb" colours: t = 0 gives a, t = 1 gives b. */
export function mixColors(a: string, b: string, t: number): string {
  const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [parts(a), parts(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Text, chips and the round play button on a coloured card. */
export const CardInk = {
  text: '#17171A',
  soft: '#3E3E46',
  chip: 'rgba(255, 255, 255, 0.55)',
  button: '#17171A',
  onButton: '#FFFFFF',
} as const;

/** Today's goal bar (orange, like the streak flame), the same in both modes. */
export const GoalColor = '#F2A21B';

/** A see-through white for chips on the coloured hero areas (on `hero`, both modes). */
export const HeroChip = 'rgba(255, 255, 255, 0.18)';

/** A card colour for an id: always the same one for the same id. */
export function cardColorOf(id: string): CardColor {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return CARD_COLOR_NAMES[hash % CARD_COLOR_NAMES.length];
}

/**
 * Values tried out in the design panel (development only), laid over the
 * theme: corner radii, shadow strength and colours.
 */
export type DesignOverrides = {
  radius?: Partial<Record<keyof typeof Radius, number>>;
  shadow?: number;
  colors?: Partial<Record<ThemeColor, string>>;
};

/** Radius and card shadow with the overrides applied. */
export function designTokens(overrides: DesignOverrides) {
  const shadow = overrides.shadow ?? DEFAULT_SHADOW;
  return {
    radius: { ...Radius, ...overrides.radius },
    shadow,
    cardShadow: cardShadow(shadow),
  };
}

/**
 * The changed values as text to paste back to Claude, which writes them
 * into this file. Only values that differ from the theme are listed.
 */
export function overridesSnippet(overrides: DesignOverrides, scheme: ColorScheme): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(overrides.radius ?? {})) {
    if (value !== Radius[key as keyof typeof Radius]) lines.push(`Radius.${key}: ${value}`);
  }
  if (overrides.shadow !== undefined && overrides.shadow !== DEFAULT_SHADOW) {
    lines.push(`Card shadow: ${overrides.shadow} %`);
  }
  for (const [key, value] of Object.entries(overrides.colors ?? {})) {
    if (value && value.toUpperCase() !== Colors[scheme][key as ThemeColor].toUpperCase()) {
      lines.push(`Colors.${scheme}.${key}: ${value}`);
    }
  }
  return lines.length ? ['Design panel values:', ...lines].join('\n') : '';
}

/** A colour written as #RGB or #RRGGBB. */
export function isHexColor(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
}

/** The colour scheme that applies: the chosen one, or the device's in "system" mode. */
export function resolveScheme(mode: AppearanceMode, device: ColorScheme | null | undefined): ColorScheme {
  if (mode === 'system') return device === 'dark' ? 'dark' : 'light';
  return mode;
}

/** All theme colours for a scheme, with the background chosen for it (a pastel, or a dark tone). */
export function themeColors(
  scheme: ColorScheme,
  pastel: Pastel,
  overrides: DesignOverrides = {},
  darkTone: DarkTone = DEFAULT_DARK_TONE,
): Record<ThemeColor, string> {
  const tone = DARK_TONES[darkTone];
  const base: Record<ThemeColor, string> =
    scheme === 'dark'
      ? {
          ...Colors.dark,
          background: tone.background,
          backgroundElement: tone.element,
          backgroundSelected: tone.selected,
          border: tone.border,
          backgroundAccent: tone.accent,
        }
      : { ...Colors.light, background: PASTELS[pastel].background, backgroundAccent: PASTELS[pastel].accent };
  // Only valid colours from the design panel are used.
  const extra = Object.fromEntries(
    Object.entries(overrides.colors ?? {}).filter(([, value]) => value !== undefined && isHexColor(value)),
  );
  return { ...base, ...extra };
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * Nunito (a rounded typeface) in four weights, loaded in the root layout.
 * On phones a custom font ignores `fontWeight`, so each weight is its own
 * font; ThemedText picks the right one from the weight. The app's text is
 * set one step heavier than the weight names say: body text (400) is
 * Nunito Medium, and headings and buttons (600 and 700) are ExtraBold.
 * Nunito has no Hangul: Korean text falls back to the system font for
 * those letters.
 */
export const FontFamily = {
  /** Body text and text fields (weights up to 400). */
  regular: 'Nunito_500Medium',
  /** 500: small labels. */
  medium: 'Nunito_600SemiBold',
  /** 600 and 700: headings, buttons, numbers. */
  bold: 'Nunito_800ExtraBold',
  /** 800 and more. */
  black: 'Nunito_900Black',
} as const;

/** The Nunito font that matches a CSS-style font weight. */
export function fontForWeight(weight: string | number | undefined): string {
  const n = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (n >= 800) return FontFamily.black;
  if (n >= 600) return FontFamily.bold;
  if (n >= 500) return FontFamily.medium;
  return FontFamily.regular;
}

/**
 * Corner radius by kind of element. Change a value here to make all such
 * elements rounder or squarer.
 */
export const Radius = {
  /** Text fields, word tiles, chips, small badges. */
  control: 14,
  /** Buttons (0 gives square buttons). */
  button: 16,
  /** Answer cards, list rows, stat boxes. */
  card: 20,
  /** Large cards and panels: the coloured header card, the feedback panel. */
  sheet: 24,
} as const;

/**
 * The soft shadow that lifts white cards off the light background (a wide
 * green-grey one and a thin dark one right under the edge); cards have no
 * border.
 */
export function cardShadow(percent: number) {
  const wide = Math.max(0, percent) / 100;
  return {
    boxShadow: `0px 6px 18px rgba(20, 60, 42, ${wide}), 0px 1px 2px rgba(0, 0, 0, ${wide * 0.6})`,
  } as const;
}
/** Strength of the card shadow in percent (the shadow's opacity). */
export const DEFAULT_SHADOW = 7;
export const CardShadow = cardShadow(DEFAULT_SHADOW);

/** The darker shade of a colour used for its raised edge. */
export function edgeOf(color: string): string {
  return mixColors(color, '#000000', 0.25);
}

/**
 * A raised edge: a 4-pixel band in a darker shade under a button or a big
 * green card, so it looks like a key that can be pressed. A shadow, not a
 * border, so it does not change the element's height. `edge` overrides the
 * shade (secondary buttons use a deeper soft green).
 */
export function raised(color: string, edge = edgeOf(color)) {
  return { boxShadow: `0px 4px 0px ${edge}` } as const;
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 800;
