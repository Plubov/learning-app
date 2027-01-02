/**
 * The app's colours, for light and dark mode. Every screen reads its colours
 * from here, so changing a value here changes it everywhere.
 *
 * Design language: style "C3" (chosen 2027-01-02, mock-ups in the Claude
 * artifact "Learning app redesign options"): black controls on a white page,
 * one block of colour per screen, big numbers, thin lines instead of
 * shadows, the font Geist. The colour of the block is the learner's choice
 * (DESIGNS). See docs/DESIGN.md.
 */

import { Platform } from 'react-native';

/** What is the same in every design. Green and red mean only right and wrong. */
export const Colors = {
  light: {
    text: '#111312',
    background: '#FFFFFF',
    // Cards: the same white, set off by a thin line (cardShadow).
    backgroundElement: '#FFFFFF',
    // The empty part of progress bars, a selected row.
    backgroundSelected: '#E1E3E0',
    textSecondary: '#626664',
    // Main buttons, progress, links.
    tint: '#111312',
    onTint: '#FFFFFF',
    danger: '#A83232',
    dangerSoft: '#FCEBEA',
    success: '#17633F',
    successSoft: '#E4F3E9',
    // Only for rewards (combo, achievements).
    warm: '#B4570F',
    border: '#DEE1DD',
    // The floating menu bar, and the pill on its open tab.
    bar: '#111312',
    onBar: '#C9CCC9',
    barActive: '#FFFFFF',
    onBarActive: '#111312',
  },
  dark: {
    text: '#F1F2F0',
    background: '#0E0F0E',
    backgroundElement: '#1A1C1A',
    backgroundSelected: '#343734',
    textSecondary: '#A4A8A4',
    tint: '#F4F4F1',
    onTint: '#111312',
    danger: '#F08A84',
    dangerSoft: '#3A1D1B',
    success: '#86D9A9',
    successSoft: '#14291D',
    warm: '#F2A65A',
    border: '#2F322F',
    bar: '#232523',
    onBar: '#B0B4B0',
    barActive: '#F4F4F1',
    onBarActive: '#111312',
  },
} as const;

/**
 * The designs to choose from (Settings → Appearance); each has a light and
 * a dark version.
 *   hero / muted           the block of colour, and secondary text on it
 *   soft                   second-choice buttons and small panels (light mode)
 *   chart                  the bars of past days on the block
 *   darkHero / darkMuted   the block in dark mode. The bold designs have
 *                          none: their block stays bright there.
 */
type Design = { hero: string; muted: string; soft: string; chart: string; darkHero?: string; darkMuted?: string };

export const DESIGNS = {
  lime: { hero: '#DDF086', muted: '#4C5A12', soft: '#F0F3E4', chart: '#B5CC4E' },
  sage: { hero: '#DCE4D0', muted: '#525D42', soft: '#EDF1E6', chart: '#BBC8A8', darkHero: '#242B1C', darkMuted: '#A9B894' },
  stone: { hero: '#EBE8E1', muted: '#5F5B52', soft: '#F3F1EC', chart: '#D2CDC1', darkHero: '#26241F', darkMuted: '#B8B2A5' },
  sky: { hero: '#CBE0F1', muted: '#3F5B70', soft: '#E9F2F9', chart: '#9FC3DF', darkHero: '#182833', darkMuted: '#93B7D1' },
  lilac: { hero: '#DBD2F5', muted: '#5A4C80', soft: '#F1EDFB', chart: '#BBABE6', darkHero: '#272138', darkMuted: '#B5A6DE' },
  rose: { hero: '#F3D0CA', muted: '#7A4840', soft: '#FBEEEB', chart: '#E0A79D', darkHero: '#352220', darkMuted: '#D9A299' },
  sun: { hero: '#FFDB66', muted: '#69500A', soft: '#F8F1DC', chart: '#E3B62F' },
  coral: { hero: '#F0735C', muted: '#47130A', soft: '#FBE9E5', chart: '#CF503A' },
} as const satisfies Record<string, Design>;

export type DesignName = keyof typeof DESIGNS;
export const DESIGN_NAMES = Object.keys(DESIGNS) as DesignName[];
/** The design until the learner picks another. */
export const DEFAULT_DESIGN: DesignName = 'lime';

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
  /** Second-choice buttons, chips and small panels. */
  tintSoft: string;
};

function designColors(scheme: ColorScheme, name: DesignName): DesignColors {
  const design: Design = DESIGNS[name];
  const { text: ink, onTint: white } = Colors.light;
  if (scheme === 'light' || !design.darkHero || !design.darkMuted) {
    return {
      hero: design.hero,
      onHero: ink,
      heroMuted: design.muted,
      heroButton: ink,
      onHeroButton: white,
      heroChart: design.chart,
      tintSoft: scheme === 'light' ? design.soft : '#232523',
    };
  }
  return {
    hero: design.darkHero,
    onHero: Colors.dark.tint,
    heroMuted: design.darkMuted,
    heroButton: Colors.dark.tint,
    onHeroButton: Colors.dark.onTint,
    heroChart: mixColors(design.darkHero, design.darkMuted, 0.45),
    tintSoft: '#232523',
  };
}

/** Whether the block is bright even in dark mode (then the phone's clock on it must be dark). */
export function heroIsBright(scheme: ColorScheme, name: DesignName): boolean {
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
  return { ...Colors[scheme], ...designColors(scheme, design), ...extra };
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
 * light: headings and buttons are Medium, only 700 and more is SemiBold.
 * Geist has no Hangul: Korean text falls back to the system font for those
 * letters.
 */
export const FontFamily = {
  /** Body text and text fields (weights up to 400). */
  regular: 'Geist_400Regular',
  /** 500 and 600: headings, buttons, labels. */
  medium: 'Geist_500Medium',
  /** 700 and more. */
  bold: 'Geist_600SemiBold',
} as const;

/** The Geist font that matches a CSS-style font weight. */
export function fontForWeight(weight: string | number | undefined): string {
  const n = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (n >= 700) return FontFamily.bold;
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
