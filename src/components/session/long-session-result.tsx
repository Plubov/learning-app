import { useEffect } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { GoalTotals } from '@/components/goal-totals';
import { Confetti } from '@/components/session/confetti';
import { usePop } from '@/components/session/motion';
import { RoundsDone } from '@/components/session/session-break';
import { SessionLayout } from '@/components/session/session-layout';
import { RewardIcon } from '@/components/reward-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSoundSetting } from '@/hooks/use-sound-setting';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration, goalTargets, reached } from '@/lib/focus';
import type { FocusProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import type { RoundKind } from '@/lib/long-session';
import { toIsoDate } from '@/lib/streak';

/** The end of a long session: the time, the rounds, and what it did for the course's goal. */
export function LongSessionResult({
  project,
  sessionMs,
  done,
  saveError,
  onClose,
}: {
  /** The course with its times as they were when the session began; null when they could not be loaded. */
  project: FocusProject | null;
  sessionMs: number;
  done: readonly RoundKind[];
  saveError: string | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const theme = useTheme();
  const { sound, toggleSound } = useSoundSetting();
  const { scale, pop } = usePop();
  useEffect(() => {
    pop();
    // Once, when the page appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const targets = project
    ? goalTargets(project.goal, project.weekMs - project.todayMs, toIsoDate(new Date()))
    : null;
  const headline =
    project && targets && reached(project.weekMs, project.weekMs + sessionMs, targets.weekMs)
      ? t('timer.weekReached')
      : project && targets && reached(project.todayMs, project.todayMs + sessionMs, targets.todayMs)
        ? t('timer.todayReached')
        : t('long.done');
  return (
    <View style={styles.fill}>
      <SessionLayout
        progress={1}
        sound={sound}
        onToggleSound={toggleSound}
        onClose={onClose}
        footer={<Button title={t('timer.done')} onPress={onClose} enterKey />}>
        <View style={styles.result}>
          <Animated.View style={{ transform: [{ scale }] }}>
            <RewardIcon name="challenge" size={104} />
          </Animated.View>
          <ThemedText type="subtitle" style={styles.center}>
            {headline}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {t('long.doneText', { time: formatDuration(sessionMs), n: done.length })}
          </ThemedText>
          <RoundsDone done={done} />
        </View>
        {project && targets && (
          <GoalTotals
            todayMs={project.todayMs + sessionMs}
            weekMs={project.weekMs + sessionMs}
            targets={targets}
          />
        )}
        {saveError && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {t('timer.saveError', { message: saveError })}
          </ThemedText>
        )}
      </SessionLayout>
      <Confetti />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  result: { alignItems: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
});
