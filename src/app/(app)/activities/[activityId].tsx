import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { RemoveButton } from '@/components/remove-button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';
import { ESTIMATES, type Activity } from '@/lib/roadmap';
import { deleteActivity, loadActivity, updateActivity } from '@/lib/roadmap-data';

const MINUTE = 60_000;

/** Changes an activity of a project or course: title, estimate, done; or deletes it. */
export default function ActivityScreen() {
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const load = useCallback(
    () =>
      loadActivity(activityId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [activityId],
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
  return <ActivityForm key={data.id} activity={data} spentMs={data.spentMs} />;
}

function ActivityForm({ activity, spentMs }: { activity: Activity; spentMs: number }) {
  const theme = useTheme();
  const { t } = useT();
  const [title, setTitle] = useState(activity.title);
  const [estimate, setEstimate] = useState(activity.estimateMinutes);
  const [done, setDone] = useState(activity.doneAt !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateActivity(activity.id, {
        title,
        estimateMinutes: estimate,
        ...(done !== (activity.doneAt !== null) && { done }),
      });
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <TextField label={t('activity.name')} value={title} onChangeText={setTitle} maxLength={200} multiline />

      <ThemedText type="smallBold">{t('activity.estimateLabel')}</ThemedText>
      <View style={styles.chips}>
        {ESTIMATES.map((minutes) => {
          const selected = estimate === minutes;
          return (
            <Pressable
              key={minutes ?? 'none'}
              onPress={() => setEstimate(minutes)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                { borderColor: selected ? theme.tint : theme.border },
                selected && { backgroundColor: theme.tintSoft },
              ]}>
              <ThemedText type="smallBold" style={selected ? { color: theme.tint } : undefined}>
                {minutes === null ? t('activity.noEstimate') : formatDuration(minutes * MINUTE)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {spentMs >= MINUTE && (
        <ThemedText themeColor="textSecondary">
          {t('activity.spent', { time: formatDuration(spentMs) })}
        </ThemedText>
      )}

      <Button
        title={done ? `✓ ${t('activity.done')}` : t('activity.open')}
        variant="secondary"
        tone={done ? 'success' : 'default'}
        onPress={() => setDone(!done)}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button title={t('common.save')} onPress={save} disabled={title.trim() === ''} busy={busy} />
      <RemoveButton
        title={t('activity.delete')}
        explanation={t('activity.deleteHint')}
        onRemove={async () => {
          await deleteActivity(activity.id);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    borderWidth: 2,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: 44,
    justifyContent: 'center',
  },
});
