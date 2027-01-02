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
    textSecondary: '#474C49',
    // Main buttons, progress, links.
    tint: '#111312',
    onTint: '#FFFFFF',
    danger: '#A83232',
    dangerSoft: '#FCEBEA',
    success: '#17633F',
    successSoft: '#E4F3E9',
    // Only for rewards (combo, achievements).
    warm: '#B4570F',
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
    danger: '#F08A84',
    dangerSoft: '#3A1D1B',
    success: '#86D9A9',
    successSoft: '#14291D',
    warm: '#F2A65A',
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
type Design = { hero: string; muted: string; chart: string; darkHero?: string; darkMuted?: string };

export const DESIGNS = {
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
  /** The design's bright colour, in both modes: second-choice buttons, icon tiles, the open tab. */
  accent: string;
  onAccent: string;
  /** A light wash of it: chips, small panels. */
  tintSoft: string;
  /** The empty part of progress bars, the bars of past days. */
  backgroundSelected: string;
};

function designColors(scheme: ColorScheme, name: DesignName): DesignColors {
  const design: Design = DESIGNS[name];
  const { text: ink, onTint: white } = Colors.light;
  const accent = { accent: design.hero, onAccent: ink };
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
