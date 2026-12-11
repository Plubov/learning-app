import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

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
 * that turns. Used for the 7-day trends (Focus tab, goal bar).
 */
export function UnfoldCard({ header, children, style, hint }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={style}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={hint}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}>
        <View style={styles.grow}>{header}</View>
        <ThemedText
          themeColor="textSecondary"
          style={[styles.arrow, open && { transform: [{ rotate: '180deg' }] }]}>
          ⌄
        </ThemedText>
      </Pressable>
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
  pressed: { opacity: 0.75 },
  arrow: { fontSize: 18, lineHeight: 22, width: 18, textAlign: 'center' },
  body: { marginTop: Spacing.two, gap: Spacing.two },
});
