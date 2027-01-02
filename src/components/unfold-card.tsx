import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** Always visible; tapping it unfolds or folds the rest. */
  header: ReactNode;
  /** Shown below the header while unfolded (e.g. a TrendChart). */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Read by screen readers, e.g. "Shows the last 7 days". */
  hint: string;
};

/**
 * A banner that unfolds on tap to show more below it, with a small arrow
 * that turns. Used for the 7-day trends (Focus tab, goal row).
 */
export function UnfoldCard({ header, children, style, hint }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={style}>
      <PressScale
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={hint}
        style={[styles.head]}>
        <View style={styles.grow}>{header}</View>
        <View style={open && { transform: [{ rotate: '180deg' }] }}>
          <AppIcon name="down" size={18} color={theme.textSecondary} />
        </View>
      </PressScale>
      {open && (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={styles.body}>
          {children}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  body: { marginTop: Spacing.two, gap: Spacing.two },
});
