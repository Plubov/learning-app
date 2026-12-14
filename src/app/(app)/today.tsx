import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { OptionCard } from '@/components/session/option-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { toIsoDate } from '@/lib/streak';
import { entryKey, MAX_TODAY, togglePlanned } from '@/lib/today';
import { loadTodayData, saveTodayPlan, type TodayData } from '@/lib/today-data';

/**
 * Plan today: every project and course with what can be done next (the
 * course's next lesson, the open activities in roadmap order); up to five
 * are picked for the Today list of the Focus tab.
 */
export default function PlanTodayScreen() {
  const theme = useTheme();
  const { t } = useT();
  const load = useCallback(
    () =>
      loadTodayData().then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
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
  return <Planner data={data} />;
}

function Planner({ data }: { data: TodayData }) {
  const theme = useTheme();
  const { t } = useT();
  const today = toIsoDate(new Date());
  const [chosen, setChosen] = useState(() =>
    data.entries.filter((e) => e.plannedFor === today).map(entryKey),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = chosen.length >= MAX_TODAY;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await saveTodayPlan(chosen, data.entries, today);
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  const option = (key: string, label: string, marker: string) => {
    const selected = chosen.includes(key);
    return (
      <OptionCard
        key={key}
        label={label}
        marker={selected ? '✓' : marker}
        state={selected ? 'selected' : 'idle'}
        disabled={full && !selected}
        compact
        onPress={() => setChosen((now) => togglePlanned(now, key))}
      />
    );
  };

  return (
    <Screen>
      <ThemedText themeColor="textSecondary">{t('today.planHint', { n: MAX_TODAY })}</ThemedText>
      {data.groups.length === 0 && <ThemedText>{t('today.nothing')}</ThemedText>}
      {data.groups.map((group) => (
        <View key={group.courseId} style={styles.group}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {group.project}
          </ThemedText>
          {group.lesson &&
            option(`lesson:${group.courseId}`, t('today.lesson', { title: group.lesson.title }), '📘')}
          {group.activities.map((activity) => option(`activity:${activity.id}`, activity.title, '○'))}
        </View>
      ))}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button title={t('today.save', { n: chosen.length, max: MAX_TODAY })} onPress={save} busy={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
});
