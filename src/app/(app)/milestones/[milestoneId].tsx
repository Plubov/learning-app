import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/button';
import { RemoveButton } from '@/components/remove-button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { isValidDate } from '@/lib/exam';
import { useT } from '@/lib/i18n';
import type { Milestone } from '@/lib/roadmap';
import { deleteMilestone, loadMilestone, updateMilestone } from '@/lib/roadmap-data';

/** Changes a milestone: title, date, reached or not; or deletes it with its activities. */
export default function MilestoneScreen() {
  const { milestoneId } = useLocalSearchParams<{ milestoneId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const load = useCallback(
    () =>
      loadMilestone(milestoneId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [milestoneId],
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
  return <MilestoneForm key={data.id} milestone={data} />;
}

function MilestoneForm({ milestone }: { milestone: Milestone }) {
  const theme = useTheme();
  const { t } = useT();
  const [title, setTitle] = useState(milestone.title);
  const [date, setDate] = useState(milestone.dueDate ?? '');
  const [reached, setReached] = useState(milestone.reachedAt !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dateValid = date.trim() === '' || isValidDate(date.trim());

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateMilestone(milestone.id, {
        title,
        dueDate: date.trim() === '' ? null : date.trim(),
        ...(reached !== (milestone.reachedAt !== null) && { reached }),
      });
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <TextField label={t('milestone.name')} value={title} onChangeText={setTitle} maxLength={200} />
      <TextField
        label={t('milestone.date')}
        placeholder="2027-03-31"
        value={date}
        onChangeText={setDate}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ThemedText type="small" themeColor={dateValid ? 'textSecondary' : 'danger'}>
        {dateValid ? t('goal.dateHint') : t('course.examInvalid')}
      </ThemedText>
      <Button
        title={reached ? `✓ ${t('milestone.reached')}` : t('milestone.notReached')}
        variant="secondary"
        tone={reached ? 'success' : 'default'}
        onPress={() => setReached(!reached)}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button
        title={t('common.save')}
        onPress={save}
        disabled={title.trim() === '' || !dateValid}
        busy={busy}
      />
      <RemoveButton
        title={t('milestone.delete')}
        explanation={t('milestone.deleteHint')}
        onRemove={async () => {
          await deleteMilestone(milestone.id);
          router.back();
        }}
      />
    </Screen>
  );
}
