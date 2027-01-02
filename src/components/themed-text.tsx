import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { FontFamily, Fonts, fontForWeight, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  // Links have the button colour unless a colour is given.
  const color = theme[themeColor ?? (type === 'linkPrimary' ? 'tint' : 'text')];
  const flat = StyleSheet.flatten([{ color }, styles[type], style]);
  return <Text style={withAppFont(tighten(flat ?? {}))} {...rest} />;
}

/** Big text is set a little tighter: loose letters look weak at that size. */
function tighten(style: TextStyle): TextStyle {
  const size = style.fontSize ?? 16;
  return size >= 24 && style.letterSpacing === undefined ? { ...style, letterSpacing: size * -0.03 } : style;
}

/**
 * Sets the Geist font that matches the style's weight. Phones ignore
 * `fontWeight` for custom fonts, and the web would
 * thicken an already bold font, so the weight is
 * dropped or capped. Styles that already name a font (code) are left alone.
 */
export function withAppFont<T extends TextStyle>(style: T): T {
  if (style.fontFamily) return style;
  const fontFamily = fontForWeight(style.fontWeight);
  return Platform.OS === 'web'
    ? // From 600 on the browser would thicken the (already bold) font file; 500
      // does not, and still makes Korean, drawn in the system font, a bit bolder.
      { ...style, fontFamily, fontWeight: fontFamily === FontFamily.regular ? 400 : 500 }
    : { ...style, fontFamily, fontWeight: undefined };
}

const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 400,
  },
  title: {
    fontSize: 34,
    fontWeight: 600,
    lineHeight: 44,
  },
  subtitle: {
    fontSize: 24,
    lineHeight: 34,
    fontWeight: 600,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    fontWeight: 600,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
