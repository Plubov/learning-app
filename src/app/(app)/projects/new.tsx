import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { GoalFields } from '@/components/goal-fields';
import { GoalStepper } from '@/components/goal-stepper';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { isValidDate } from '@/lib/exam';
import { GOAL_STEPS, type TimeGoal } from '@/lib/focus';
import { createProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';

/**
 * A new plain project: a name and a goal, optionally why and by when, and a
 * time goal per day or week. The roadmap is made on the project's page,
 * which opens next.
 */
export default function NewProjectScreen() {
  const { t } = useT();
  const theme = useTheme();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [why, setWhy] = useState('');
  const [date, setDate] = useState('');
  const [timeGoal, setTimeGoal] = useState<TimeGoal | null>({ per: 'week', minutes: GOAL_STEPS.week.first });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = name.trim() !== '' && goal.trim() !== '' && (date.trim() === '' || isValidDate(date.trim()));

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const id = await createProject({ name, goal, why, targetDate: date, timeGoal });
      router.replace(`/projects/${id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('project.new') }} />
      <TextField
        label={t('project.name')}
        placeholder={t('project.namePlaceholder')}
        value={name}
        onChangeText={setName}
        maxLength={120}
        autoFocus
      />
      <GoalFields goal={goal} why={why} date={date} onGoal={setGoal} onWhy={setWhy} onDate={setDate} />
      <ThemedText type="smallBold">{t('project.timeGoal')}</ThemedText>
      <GoalStepper goal={timeGoal} onChange={setTimeGoal} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button title={t('project.create')} onPress={create} disabled={!ready} busy={busy} />
    </Screen>
  );
}
