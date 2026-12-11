/**
 * The app's colours, for light and dark mode. Every screen reads its colours
 * from here, so changing a value here changes it everywhere.
 *
 * Design language: the "Todo List App" Figma community template (calm sage
 * green on light grey, white cards, Poppins). See docs/DESIGN.md for the
 * source values and why some were made a little darker.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    // Near white with a breath of green; AppBackground adds soft sage patches.
    background: '#F6F8F7',
    // Colour of the soft patches AppBackground draws on the page.
    backgroundAccent: '#55847A',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E2E8E6',
    textSecondary: '#5A5A5A',
    // Sage green, a little darker than the template's #55847A so white text
    // on buttons and green text on grey stay easy to read.
    tint: '#467268',
    tintSoft: '#E8F1EE',
    // Large coloured areas (header of home and course screens, decoration):
    // the template's #55847A, a shade darker so small white text on it is readable.
    hero: '#4D7A70',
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
    border: '#E1E6E4',
  },
  dark: {
    text: '#F2F2F2',
    background: '#131716',
    backgroundAccent: '#355E55',
    backgroundElement: '#222826',
    backgroundSelected: '#2C3532',
    textSecondary: '#A7B0AC',
    tint: '#8DBDB1',
    tintSoft: '#22332F',
    hero: '#355E55',
    onHero: '#FFFFFF',
    onTint: '#0F1412',
    danger: '#F07A73',
    dangerSoft: '#3B1F1D',
    success: '#6FC28F',
    successSoft: '#18301F',
    flashcards: '#B9A2E0',
    flashcardsSoft: '#2A2238',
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
  sage: { background: '#F6F8F7', accent: '#55847A' },
  mint: { background: '#EFF8F2', accent: '#6DBB92' },
  sky: { background: '#EFF5FB', accent: '#7FAEDB' },
  lavender: { background: '#F4F1FB', accent: '#A898D9' },
  rose: { background: '#FCF0F3', accent: '#E39AB0' },
  peach: { background: '#FDF2EA', accent: '#EFA985' },
  butter: { background: '#FCF8E8', accent: '#E2C866' },
} as const;

export type Pastel = keyof typeof PASTELS;
export const PASTEL_NAMES = Object.keys(PASTELS) as Pastel[];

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

/** All theme colours for a scheme; in light mode with the chosen pastel background. */
export function themeColors(
  scheme: ColorScheme,
  pastel: Pastel,
  overrides: DesignOverrides = {},
): Record<ThemeColor, string> {
  const base: Record<ThemeColor, string> =
    scheme === 'dark'
      ? Colors.dark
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
 * Poppins in four weights, loaded in the root layout. On phones a custom
 * font ignores `fontWeight`, so each weight is its own font; ThemedText
 * picks the right one from the weight. Poppins has no Hangul: Korean text
 * falls back to the system font for those letters.
 */
export const FontFamily = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

/** The Poppins font that matches a CSS-style font weight. */
export function fontForWeight(weight: string | number | undefined): string {
  const n = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (n >= 700) return FontFamily.bold;
  if (n >= 600) return FontFamily.semiBold;
  if (n >= 500) return FontFamily.medium;
  return FontFamily.regular;
}

/**
 * Corner radius by kind of element. Change a value here to make all such
 * elements rounder or squarer.
 */
export const Radius = {
  /** Text fields, word tiles, chips, small badges. */
  control: 12,
  /** Buttons (0 gives square buttons). */
  button: 14,
  /** Answer cards, list rows, stat boxes. */
  card: 16,
  /** Large cards and panels: the coloured header card, the feedback panel. */
  sheet: 24,
} as const;

/**
 * The soft, wide shadow that lifts white cards off the light background;
 * cards have no border.
 */
export function cardShadow(percent: number) {
  return { boxShadow: `0px 4px 24px rgba(0, 0, 0, ${Math.max(0, percent) / 100})` } as const;
}
/** Strength of the card shadow in percent (the shadow's opacity). */
export const DEFAULT_SHADOW = 7;
export const CardShadow = cardShadow(DEFAULT_SHADOW);

/** A coloured glow under a main button, in the button's own colour. */
export function glow(color: string) {
  return { boxShadow: `0px 8px 18px ${color}59` } as const;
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
