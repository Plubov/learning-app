/**
 * The app's colours, for light and dark mode. Every screen reads its colours
 * from here, so changing a value here changes it everywhere.
 *
 * Design language: the "Todo List App" Figma community template (calm sage
 * green on light grey, white cards, Poppins). See docs/DESIGN.md for the
 * source values and why some were made a little darker.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    // Near white with a breath of green; AppBackground adds soft sage patches.
    background: '#F6F8F7',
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
export const CardShadow = {
  boxShadow: '0px 4px 24px rgba(0, 0, 0, 0.07)',
} as const;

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
