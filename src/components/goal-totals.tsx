import { StyleSheet } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { formatDuration, share, type GoalTargets } from '@/lib/focus';
import { useT } from '@/lib/i18n';

/**
 * Time studied today and this week on a course or project, with a bar for
 * each goal. Shows what was achieved, never what is missing.
 */
export function GoalTotals({
  todayMs,
  weekMs,
  targets,
}: {
  todayMs: number;
  weekMs: number;
  targets: GoalTargets;
}) {
  const { t } = useT();
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold">
        {targets.todayMs
          ? t('focus.today', { done: formatDuration(todayMs), goal: formatDuration(targets.todayMs) })
          : t('focus.todayDone', { done: formatDuration(todayMs) })}
      </ThemedText>
      {targets.todayMs ? <ProgressBar value={share(todayMs, targets.todayMs)} /> : null}
      <ThemedText type="small" themeColor="textSecondary">
        {targets.weekMs !== null
          ? t('focus.week', { done: formatDuration(weekMs), goal: formatDuration(targets.weekMs) })
          : t('focus.weekDone', { done: formatDuration(weekMs) })}
      </ThemedText>
      {targets.weekMs !== null && <ProgressBar value={share(weekMs, targets.weekMs)} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
});
