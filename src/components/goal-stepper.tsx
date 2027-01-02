import { Pressable, StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration, GOAL_STEPS, stepGoal, switchGoal, type TimeGoal } from '@/lib/focus';
import { useT } from '@/lib/i18n';

const MINUTE = 60_000;
const KINDS = ['day', 'week', 'none'] as const;

/**
 * The time goal of a course or project: per day, per week or none, and the
 * amount with − and + (15 minutes a day, 30 minutes a week per step).
 */
export function GoalStepper({
  goal,
  onChange,
}: {
  goal: TimeGoal | null;
  onChange: (goal: TimeGoal | null) => void;
}) {
  const { t } = useT();
  return (
    <View style={styles.box}>
      <ChoiceChips
        options={KINDS}
        value={goal?.per ?? 'none'}
        label={(kind) =>
          t(kind === 'day' ? 'project.goalDay' : kind === 'week' ? 'project.goalWeek' : 'project.noGoal')
        }
        onChange={(kind) => onChange(switchGoal(goal, kind))}
      />
      {goal && (
        <ThemedView type="backgroundElement" style={styles.row}>
          <StepButton
            label="−"
            accessibilityLabel={t('project.lowerGoal')}
            disabled={goal.minutes <= GOAL_STEPS[goal.per].step}
            onPress={() => onChange(stepGoal(goal, -1))}
          />
          <View style={styles.middle}>
            <ThemedText style={styles.value}>
              {t(goal.per === 'day' ? 'project.everyDay' : 'project.perWeek', {
                time: formatDuration(goal.minutes * MINUTE),
              })}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {goal.per === 'day'
                ? t('project.aboutWeek', { time: formatDuration(goal.minutes * 7 * MINUTE) })
                : t('project.perDay', { time: formatDuration(Math.ceil(goal.minutes / 7) * MINUTE) })}
            </ThemedText>
          </View>
          <StepButton
            label="+"
            accessibilityLabel={t('project.raiseGoal')}
            disabled={goal.minutes >= GOAL_STEPS[goal.per].max}
            onPress={() => onChange(stepGoal(goal, 1))}
          />
        </ThemedView>
      )}
    </View>
  );
}

function StepButton(props: {
  label: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: theme.accent },
        (props.disabled || pressed) && styles.dimmed,
      ]}>
      <ThemedText style={[styles.stepLabel, { color: theme.onAccent }]}>{props.label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  middle: { alignItems: 'center', flex: 1 },
  value: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
  step: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 24, lineHeight: 28 },
  dimmed: { opacity: 0.4 },
});
