import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A screen's block of colour (the colour of the chosen design): what
 * matters most on the page. At most one per screen. Text in it uses
 * `onHero` and `heroMuted`, buttons and bars their `onHero` look.
 */
export function HeroBlock({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[styles.block, { backgroundColor: theme.hero }, style]}>{children}</View>;
}

/** A very large number with its unit: "13 min", "25 %". */
export function BigNumber({ value, unit, size = 96 }: { value: string; unit: string; size?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.number}>
      <ThemedText
        style={{
          color: theme.onHero,
          fontSize: size,
          lineHeight: size,
          letterSpacing: size * -0.06,
          fontWeight: 500,
        }}>
        {value}
      </ThemedText>
      <ThemedText
        style={{ color: theme.heroMuted, fontSize: size * 0.27, lineHeight: size * 0.36, fontWeight: 500 }}>
        {unit}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: Radius.sheet, padding: Spacing.four, gap: Spacing.three },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two + Spacing.half },
});
