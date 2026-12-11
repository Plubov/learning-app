import { Animated, StyleSheet, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTokens } from '@/hooks/use-theme';

/**
 * The rewarding end of a session (lesson, practice, review, conversation):
 * a medal (everything right at the first try) or a party popper that pops in, the headline, one line, and a row of numbers.
 * Shown inside a SessionLayout, with confetti over it.
 */
export function ResultSummary({
  perfect,
  title,
  text,
  stats,
  scale,
}: {
  /** Everything right at the first try: a trophy instead of the party popper. */
  perfect: boolean;
  title: string;
  text: string;
  /** The numbers below; `icon` is drawn in front of the value. */
  stats: { value: string; label: string; icon?: AppIconName }[];
  /** The pop animation of the trophy (usePop). */
  scale: Animated.Value;
}) {
  // Card shadow comes from ThemedView; the radius follows the design panel.
  const { radius } = useTokens();
  return (
    <View style={styles.result}>
      {perfect ? (
        <Animated.View style={{ transform: [{ scale }] }}>
          <AppIcon name="challenge" size={104} />
        </Animated.View>
      ) : (
        <Animated.Text style={[styles.trophy, { transform: [{ scale }] }]}>🎉</Animated.Text>
      )}
      <ThemedText type="subtitle" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {text}
      </ThemedText>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <ThemedView key={stat.label} type="backgroundElement" style={[styles.stat, { borderRadius: radius.card }]}>
            <View style={styles.statRow}>
              {stat.icon && <AppIcon name={stat.icon} size={22} />}
              <ThemedText style={styles.statValue}>{stat.value}</ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {stat.label}
            </ThemedText>
          </ThemedView>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: Spacing.three },
  trophy: { fontSize: 88, lineHeight: 104 },
  center: { textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.two, alignSelf: 'stretch' },
  stat: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.three,
    gap: Spacing.one,
  },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  statValue: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
});
