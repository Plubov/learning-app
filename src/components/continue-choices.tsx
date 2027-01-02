import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoiceChips } from '@/components/choice-chips';
import { GoalTotals } from '@/components/goal-totals';
import { IconTile } from '@/components/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTokens } from '@/hooks/use-theme';
import { goalTargets } from '@/lib/focus';
import type { FocusProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { SESSION_LENGTHS, type SessionLength } from '@/lib/long-session';
import { toIsoDate } from '@/lib/streak';

/**
 * "How do you want to work?" after Continue on a course: a long exercise
 * session in the app (with its length), or studying alone with the timer.
 * A course without a plan, and a plain project, only have the timer.
 */
export function ContinueChoices({
  project,
  onExercises,
  onAlone,
}: {
  project: FocusProject;
  onExercises: (minutes: SessionLength) => void;
  onAlone: () => void;
}) {
  const { t } = useT();
  const { cardShadow } = useTokens();
  const [minutes, setMinutes] = useState<SessionLength>(45);
  const exercises = project.kind !== 'project' && project.planned;
  return (
    <>
      <ThemedText type="subtitle">{project.title}</ThemedText>
      <GoalTotals
        todayMs={project.todayMs}
        weekMs={project.weekMs}
        targets={goalTargets(project.goal, project.weekMs - project.todayMs, toIsoDate(new Date()))}
      />

      {exercises && (
        <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
          <View style={styles.head}>
            <IconTile icon="lesson" size={44} />
            <View style={styles.grow}>
              <ThemedText style={styles.title}>{t('continue.exercises')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('continue.exercisesText')}
              </ThemedText>
            </View>
          </View>
          <ChoiceChips
            options={SESSION_LENGTHS}
            value={minutes}
            label={(n) => t('continue.minutes', { n })}
            onChange={setMinutes}
          />
          <Button title={t('continue.startExercises')} onPress={() => onExercises(minutes)} />
        </ThemedView>
      )}

      <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
        <View style={styles.head}>
          <IconTile icon="focus" size={44} />
          <View style={styles.grow}>
            <ThemedText style={styles.title}>{t('continue.alone')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('continue.aloneText')}
            </ThemedText>
          </View>
        </View>
        <Button
          title={t('continue.startAlone')}
          variant={exercises ? 'secondary' : 'primary'}
          onPress={onAlone}
        />
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.sheet, padding: Spacing.four, gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  grow: { flex: 1, gap: 2 },
  title: { fontSize: 18, lineHeight: 26, fontWeight: 700 },
});
