/**
 * The app's colours, for light and dark mode. Every screen reads its colours
 * from here, so changing a value here changes it everywhere.
 *
 * Design language: style "C3" (chosen 2027-01-02, mock-ups in the Claude
 * artifact "Learning app redesign options"): flat round controls, one block
 * of colour per screen, big numbers, thin lines instead of shadows, the
 * font Geist. The default design "Original" has the colours of the earlier
 * style D1 (green, vanilla); others can be chosen (DESIGNS). Flashcards,
 * goals, courses and icons have colours of their own in every design. See docs/DESIGN.md.
 */

import { Platform } from 'react-native';

/** What is the same in every design, unless the design says otherwise (Original does). */
export const Colors = {
  light: {
    text: '#111312',
    background: '#FFFFFF',
    // Cards: the same white, set off by a thin line (cardShadow).
    backgroundElement: '#FFFFFF',
    textSecondary: '#474C49',
    // Main buttons, progress, links.
    tint: '#111312',
    onTint: '#FFFFFF',
    danger: '#A12A2A',
    dangerSoft: '#FBD5D1',
    success: '#135A38',
    successSoft: '#C9EBD3',
    // Colours with a meaning, the same in every design: flashcards are
    // violet, today's goal is orange, numbers about memory blue, time warm.
    warm: '#A84E08',
    info: '#1A6285',
    flashcards: '#6B4F9E',
    onFlashcards: '#FFFFFF',
    flashcardsSoft: '#E2D8F3',
    onFlashcardsSoft: '#4B3578',
    goal: '#F2A21B',
    border: '#C6CBC5',
    // The floating menu bar (the pill on its open tab is `accent`).
    bar: '#111312',
    onBar: '#DADDDA',
  },
  dark: {
    text: '#F1F2F0',
    background: '#0E0F0E',
    backgroundElement: '#1A1C1A',
    textSecondary: '#C6CAC6',
    tint: '#F4F4F1',
    onTint: '#111312',
    danger: '#FF9F98',
    dangerSoft: '#5E2422',
    success: '#8FE6B3',
    successSoft: '#1B5234',
    warm: '#F2A65A',
    info: '#7CC6EA',
    flashcards: '#B9A2E0',
    onFlashcards: '#0F1412',
    flashcardsSoft: '#3A2F52',
    onFlashcardsSoft: '#DCCDF7',
    goal: '#F2A21B',
    border: '#474B47',
    bar: '#232523',
    onBar: '#CDD1CD',
  },
} as const;

/**
 * The designs to choose from (Settings → Appearance); each has a light and
 * a dark version.
 *   hero / muted           the block of colour, and secondary text on it;
 *                          second-choice buttons have the block's colour too
 *   chart                  a stronger shade: the bars of past days
 *   darkHero / darkMuted   the block in dark mode. The bold designs have
 *                          none: their block stays bright there.
 */
type Design = {
  hero: string;
  muted: string;
  chart: string;
  darkHero?: string;
  darkMuted?: string;
  /** Colours of its own beyond the block (Original). */
  light?: Partial<Record<ThemeColor, string>>;
  dark?: Partial<Record<ThemeColor, string>>;
};

/** Original's block: the same deep green with white text in both modes. */
const GREEN_BLOCK = {
  hero: '#176F49',
  onHero: '#FFFFFF',
  heroMuted: '#D9F2E6',
  heroButton: '#FFFFFF',
  onHeroButton: '#12583A',
  heroChart: '#57A883',
} as const;

export const DESIGNS = {
  // The colours the app had before the designs (style D1, 2026-12-15):
  // green buttons on a vanilla page with white cards.
  original: {
    hero: GREEN_BLOCK.hero,
    muted: GREEN_BLOCK.heroMuted,
    chart: GREEN_BLOCK.heroChart,
    light: {
      ...GREEN_BLOCK,
      text: '#1D2925',
      textSecondary: '#46534E',
      background: '#FCF8E8',
      backgroundElement: '#FFFFFF',
      backgroundSelected: '#DCE6E0',
      border: '#D8D5C2',
      tint: '#1B7A52',
      accent: '#CDEBDB',
      onAccent: '#0F4A31',
      tintSoft: '#E2F4EB',
      success: '#175C32',
      successSoft: '#C9EBD3',
      bar: '#FFFFFF',
      onBar: '#46534E',
      barActive: '#1B7A52',
      onBarActive: '#FFFFFF',
    },
    dark: {
      ...GREEN_BLOCK,
      text: '#F2F2F2',
      background: '#131716',
      backgroundElement: '#222826',
      backgroundSelected: '#3A4542',
      border: '#46514D',
      tint: '#5FD3A0',
      onTint: '#0F1412',
      accent: '#24503E',
      onAccent: '#C4F3DD',
      tintSoft: '#1C3A2E',
      bar: '#2A312F',
      onBar: '#C6CAC6',
      barActive: '#5FD3A0',
      onBarActive: '#0F1412',
    },
  },
  lime: { hero: '#DDF086', muted: '#36400D', chart: '#B2CB45' },
  sage: { hero: '#CFDEB6', muted: '#39442B', chart: '#A3BA82', darkHero: '#36432A', darkMuted: '#CBDAB6' },
  stone: { hero: '#E6DECD', muted: '#48433A', chart: '#C6BA9F', darkHero: '#3D382D', darkMuted: '#DAD3C4' },
  sky: { hero: '#B3D8F6', muted: '#253F53', chart: '#7DB4DF', darkHero: '#1D3F57', darkMuted: '#B8D6EC' },
  lilac: { hero: '#CFC1F8', muted: '#3F325F', chart: '#A48DE6', darkHero: '#3B2F60', darkMuted: '#D2C7F2' },
  rose: { hero: '#F7C0B6', muted: '#5C2E27', chart: '#E08F80', darkHero: '#56302A', darkMuted: '#F0C6BE' },
  sun: { hero: '#FFD84F', muted: '#4D3A04', chart: '#DEAC1B' },
  coral: { hero: '#FF8068', muted: '#390D05', chart: '#CB4A33' },
} as const satisfies Record<string, Design>;

export type DesignName = keyof typeof DESIGNS;
export const DESIGN_NAMES = Object.keys(DESIGNS) as DesignName[];
/** The design until the learner picks another. */
export const DEFAULT_DESIGN: DesignName = 'original';

/** The colours that come from the design. */
type DesignColors = {
  /** The block of colour at the top of a screen. */
  hero: string;
  onHero: string;
  /** Secondary text on it. */
  heroMuted: string;
  /** The main button on it. */
  heroButton: string;
  onHeroButton: string;
  /** Quiet shapes on it: chart bars, the empty part of a progress bar. */
  heroChart: string;
  /** The design's bright colour, in both modes: second-choice buttons, icon tiles, the open tab. */
  accent: string;
  onAccent: string;
  /** A light wash of it: chips, small panels. */
  tintSoft: string;
  /** The empty part of progress bars, the bars of past days. */
  backgroundSelected: string;
  /** The open tab in the menu bar. */
  barActive: string;
  onBarActive: string;
};

function designColors(scheme: ColorScheme, name: DesignName): DesignColors {
  const design: Design = DESIGNS[name];
  const { text: ink, onTint: white } = Colors.light;
  const accent = { accent: design.hero, onAccent: ink, barActive: design.hero, onBarActive: ink };
  const wash =
    scheme === 'light'
      ? // The bold colours need more white to be a quiet wash.
        {
          tintSoft: mixColors(design.hero, white, design.darkHero ? 0.55 : 0.65),
          backgroundSelected: mixColors(design.chart, white, 0.4),
        }
      : {
          tintSoft: mixColors(Colors.dark.backgroundElement, design.hero, 0.16),
          backgroundSelected: mixColors(Colors.dark.backgroundElement, design.hero, 0.28),
        };
  if (scheme === 'light' || !design.darkHero || !design.darkMuted) {
    return {
      ...accent,
      ...wash,
      hero: design.hero,
      onHero: ink,
      heroMuted: design.muted,
      heroButton: ink,
      onHeroButton: white,
      heroChart: design.chart,
    };
  }
  return {
    ...accent,
    ...wash,
    hero: design.darkHero,
    onHero: Colors.dark.tint,
    heroMuted: design.darkMuted,
    heroButton: Colors.dark.tint,
    onHeroButton: Colors.dark.onTint,
    heroChart: mixColors(design.darkHero, design.darkMuted, 0.4),
  };
}

/** Whether the block is bright (then the phone's clock on it must be dark). */
export function heroIsBright(scheme: ColorScheme, name: DesignName): boolean {
  if (name === 'original') return false;
  return scheme === 'light' || !('darkHero' in DESIGNS[name]);
}

export type ThemeColor = (keyof typeof Colors.light & keyof typeof Colors.dark) | keyof DesignColors;

export type ColorScheme = 'light' | 'dark';
/** Light, dark, or whatever the device is set to. */
export type AppearanceMode = 'system' | ColorScheme;

/**
 * Colours of the rewards (`src/components/reward-icon.tsx`: rubies, flame,
 * medals, in the "soft gradient" style). Everything else uses the line icons
 * in the text colour: `fill` is the light top of the gradient, `vivid` the
 * colour it runs into, `deep` the shaded parts and details. The same in
 * light and dark mode.
 */
export const ICON_COLORS = {
  ruby: { fill: '#F6A3B7', vivid: '#E23A62', deep: '#B5244B' },
  streak: { fill: '#FBC9A4', vivid: '#F07A2E', deep: '#C2561F' },
  /** The streak flame frozen: kept by a streak freeze, today not done yet. */
  streakIce: { fill: '#E4F6FF', vivid: '#7CCBF0', deep: '#2A7DA8' },
  daily: { fill: '#F6E7A6', vivid: '#F2C230', deep: '#9A7A12' },
  challenge: { fill: '#F6E2A0', vivid: '#F2B92E', deep: '#8A6A0A' },
  star: { fill: '#FBE7A1', vivid: '#F5C22E', deep: '#A87F0C' },
} as const;

/** The colours of a block that does not follow the design (see HeroTone). */
export type HeroColors = Pick<
  Record<ThemeColor, string>,
  'hero' | 'onHero' | 'heroMuted' | 'heroButton' | 'onHeroButton' | 'heroChart'
>;

/**
 * Courses and projects each have a colour of their own, in every design: a
 * bright pastel with dark text, the same in light and dark mode. Which one
 * follows from the id (courseColors), so it stays the same.
 */
export const COURSE_COLORS = {
  pink: { fill: '#F8C8E4', deep: '#E77FBF' },
  mint: { fill: '#A3E8CD', deep: '#3FBF8E' },
  sky: { fill: '#B7E3F5', deep: '#4FAFD9' },
  lilac: { fill: '#D9CFF7', deep: '#8F7BDB' },
  peach: { fill: '#FBD5B8', deep: '#EE9158' },
  lemon: { fill: '#F3E6A4', deep: '#D2B12C' },
} as const;

export type CourseColor = keyof typeof COURSE_COLORS;
export const COURSE_COLOR_NAMES = Object.keys(COURSE_COLORS) as CourseColor[];

/** The colour for an id: always the same one for the same id. */
export function courseColorOf(id: string): CourseColor {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return COURSE_COLOR_NAMES[hash % COURSE_COLOR_NAMES.length];
}

/** A block in a course's colour. */
export function courseHero(id: string): HeroColors {
  const { fill, deep } = COURSE_COLORS[courseColorOf(id)];
  return {
    hero: fill,
    onHero: '#17171A',
    heroMuted: '#3A3A42',
    heroButton: '#17171A',
    onHeroButton: '#FFFFFF',
    heroChart: mixColors(fill, deep, 0.6),
  };
}

/** A block for flashcards: violet. */
export function flashcardHero(scheme: ColorScheme): HeroColors {
  const c = Colors[scheme];
  return {
    hero: c.flashcardsSoft,
    onHero: c.text,
    heroMuted: c.onFlashcardsSoft,
    heroButton: c.flashcards,
    onHeroButton: c.onFlashcards,
    heroChart: mixColors(c.flashcardsSoft, c.flashcards, 0.35),
  };
}

/** A flashcard once its typed answer is checked: green when right, red when wrong. */
export function answerHero(colors: Record<ThemeColor, string>, correct: boolean): HeroColors {
  const [fill, ink] = correct ? [colors.successSoft, colors.success] : [colors.dangerSoft, colors.danger];
  return {
    hero: fill,
    onHero: colors.text,
    heroMuted: ink,
    heroButton: ink,
    onHeroButton: colors.onTint,
    heroChart: mixColors(fill, ink, 0.4),
  };
}

/** The four rating buttons of a flashcard, from Again to Easy: a fill and the text on it. */
export const RATING_TONES = {
  1: { light: ['#FBD5D1', '#8F2323'], dark: ['#5E2422', '#FFC2BD'] },
  2: { light: ['#FCDDB4', '#7D4303'], dark: ['#5A3A12', '#FBD09A'] },
  3: { light: ['#C9EBD3', '#135A38'], dark: ['#1B5234', '#A9F0C6'] },
  4: { light: ['#C6E4F7', '#17536F'], dark: ['#1C4760', '#B7E3F5'] },
} as const;

/** Colours of the icon tiles by what they stand for: a soft fill and the icon on it. */
export const ICON_TONES = {
  pink: { light: ['#FBD9E2', '#A81F45'], dark: ['#4A2430', '#F6A3B7'] },
  orange: { light: ['#FCDDC4', '#A4450F'], dark: ['#4A2E1C', '#FBC9A4'] },
  violet: { light: ['#E2D8F3', '#553C85'], dark: ['#3A2F52', '#D9CFF7'] },
  blue: { light: ['#CDEAF7', '#1A6285'], dark: ['#1C3D4C', '#B7E3F5'] },
  yellow: { light: ['#F8E9AE', '#73590A'], dark: ['#443A17', '#F6E7A6'] },
  green: { light: ['#BFEEDB', '#17664A'], dark: ['#1B4235', '#A3E8CD'] },
} as const;

export type IconTone = keyof typeof ICON_TONES;

/** Mixes two "#rrggbb" colours: t = 0 gives a, t = 1 gives b. */
export function mixColors(a: string, b: string, t: number): string {
  const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [parts(a), parts(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/**
 * Values tried out in the design panel (development only), laid over the
 * theme: corner radii and colours.
 */
export type DesignOverrides = {
  radius?: Partial<Record<keyof typeof Radius, number>>;
  colors?: Partial<Record<ThemeColor, string>>;
};

/** Radius and the thin line around cards, with the overrides applied. */
export function designTokens(overrides: DesignOverrides, border: string = Colors.light.border) {
  return {
    radius: { ...Radius, ...overrides.radius },
    cardShadow: cardLine(border),
  };
}

/**
 * The changed values as text to paste back to Claude, which writes them
 * into this file. Only values that differ from the theme are listed.
 */
export function overridesSnippet(
  overrides: DesignOverrides,
  scheme: ColorScheme,
  design: DesignName = DEFAULT_DESIGN,
): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(overrides.radius ?? {})) {
    if (value !== Radius[key as keyof typeof Radius]) lines.push(`Radius.${key}: ${value}`);
  }
  const base = themeColors(scheme, design);
  for (const [key, value] of Object.entries(overrides.colors ?? {})) {
    if (value && value.toUpperCase() !== base[key as ThemeColor].toUpperCase()) {
      lines.push(`${scheme}.${key} (${design}): ${value}`);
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

/** All theme colours for a scheme and the chosen design. */
export function themeColors(
  scheme: ColorScheme,
  design: DesignName = DEFAULT_DESIGN,
  overrides: DesignOverrides = {},
): Record<ThemeColor, string> {
  // Only valid colours from the design panel are used.
  const extra = Object.fromEntries(
    Object.entries(overrides.colors ?? {}).filter(([, value]) => value !== undefined && isHexColor(value)),
  );
  const own: Design = DESIGNS[design];
  return { ...Colors[scheme], ...designColors(scheme, design), ...own[scheme], ...extra };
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
 * Geist (a clean, modern typeface) in three weights, loaded in the root
 * layout. On phones a custom font ignores `fontWeight`, so each weight is
 * its own font; ThemedText picks the right one from the weight. The look is
 * clear: headings and buttons are SemiBold, labels and big numbers Medium.
 * Geist has no Hangul: Korean text falls back to the system font for those
 * letters.
 */
export const FontFamily = {
  /** Body text and text fields (weights up to 400). */
  regular: 'Geist_400Regular',
  /** 500: labels, very large numbers. */
  medium: 'Geist_500Medium',
  /** 600 and more: headings, buttons. */
  bold: 'Geist_600SemiBold',
} as const;

/** The Geist font that matches a CSS-style font weight. */
export function fontForWeight(weight: string | number | undefined): string {
  const n = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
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
  /** Buttons: fully round ends. */
  button: 28,
  /** Answer cards, list rows, stat boxes. */
  card: 20,
  /** The blocks of colour and large panels. */
  sheet: 30,
} as const;

/**
 * The thin line around cards. It is drawn as a shadow without blur, so it
 * takes no room and a card keeps its size.
 */
export function cardLine(color: string) {
  return { boxShadow: `0px 0px 0px 1px ${color}` } as const;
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
