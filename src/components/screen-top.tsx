import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { heroIsBright, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';
import { useT } from '@/lib/i18n';

/**
 * The top of a tab: its title, something small on the right (rubies, a
 * total) and the settings button. With `filled` it is the screen's block of
 * colour with round lower corners, and `children` stand in it. Goes into
 * `top` of Screen.
 */
export function ScreenTop({
  title,
  large = true,
  filled,
  right,
  children,
}: {
  title: string;
  /** False: the title is a quiet line (the greeting on Home, where the number below is the headline). */
  large?: boolean;
  filled?: boolean;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useT();
  const { scheme, design } = useAppearance();
  const focused = useIsFocused();
  const ink = filled ? theme.onHero : theme.text;
  return (
    <View style={[styles.block, filled && [styles.filled, { backgroundColor: theme.hero }]]}>
      {/* The phone's clock and battery: dark on a bright block, also in dark mode. */}
      {focused && filled && scheme === 'dark' && heroIsBright(scheme, design) && <StatusBar style="dark" />}
      <View style={styles.inner}>
        <View style={styles.row}>
          <ThemedText
            accessibilityRole="header"
            numberOfLines={1}
            style={[large ? styles.large : styles.quiet, styles.grow, { color: ink }]}>
            {title}
          </ThemedText>
          {right}
          <PressScale
            small
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
            hitSlop={Spacing.three}>
            <AppIcon name="settings" color={ink} size={22} />
          </PressScale>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingTop: Spacing.four, paddingHorizontal: Spacing.three, alignItems: 'center' },
  filled: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    marginBottom: Spacing.two,
    borderBottomLeftRadius: Radius.sheet,
    borderBottomRightRadius: Radius.sheet,
  },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 40 },
  grow: { flex: 1 },
  large: { fontSize: 34, lineHeight: 40, fontWeight: 500 },
  quiet: { fontSize: 16, lineHeight: 24, fontWeight: 500 },
});
