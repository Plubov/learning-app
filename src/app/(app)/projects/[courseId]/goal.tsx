import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { GoalFields } from '@/components/goal-fields';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { isValidDate } from '@/lib/exam';
import { useT } from '@/lib/i18n';
import { loadProjectPlan, saveProjectGoal, type ProjectPlan } from '@/lib/roadmap-data';

/** Changes a project's goal, why it matters and its target date. */
export default function GoalScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const load = useCallback(
    () =>
      loadProjectPlan(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [courseId],
  );
  const { data, error } = useFocusQuery(load);
  if (!data) {
    return (
      <Screen>
        <ThemedText style={error ? { color: theme.danger } : undefined} themeColor="textSecondary">
          {error ?? t('common.loading')}
        </ThemedText>
      </Screen>
    );
  }
  return <GoalForm key={data.id} plan={data} />;
}

function GoalForm({ plan }: { plan: ProjectPlan }) {
  const theme = useTheme();
  const { t } = useT();
  const [goal, setGoal] = useState(plan.goal);
  const [why, setWhy] = useState(plan.why ?? '');
  const [date, setDate] = useState(plan.targetDate ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dateValid = date.trim() === '' || isValidDate(date.trim());

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await saveProjectGoal(plan.id, { goal, why, targetDate: date });
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <GoalFields
        goal={goal}
        why={why}
        date={date}
        onGoal={setGoal}
        onWhy={setWhy}
        onDate={setDate}
        autoFocus
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button
        title={t('common.save')}
        onPress={save}
        disabled={goal.trim() === '' || !dateValid}
        busy={busy}
      />
    </Screen>
  );
}
