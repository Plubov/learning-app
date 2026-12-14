import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';
import type { Activity } from '@/lib/roadmap';

const MINUTE = 60_000;

type Props = {
  activities: Activity[];
  /** Focus time per activity, in milliseconds. */
  spentMs: Map<string, number>;
  /** Marks an activity done or open again; the list shows the change at once. */
  onToggle: (activity: Activity, done: boolean) => Promise<void>;
  onOpen: (activity: Activity) => void;
  /** Adds an activity with this title; leave out for a list without "+ Add activity". */
  onAdd?: (title: string) => Promise<void>;
};

/**
 * The activities of a milestone or course stage: a circle to tick each one
 * off, its title, estimate and time spent; tapping the row opens it for
 * editing. "+ Add activity" turns into a field that stays open for the next
 * one after Enter.
 */
export function ActivityList({ activities, spentMs, onToggle, onOpen, onAdd }: Props) {
  const theme = useTheme();
  const { t } = useT();
  // Ticks not reloaded yet: shown at once, taken back if saving fails.
  const [ticked, setTicked] = useState<Map<string, boolean>>(new Map());
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  function toggle(activity: Activity) {
    const done = !(ticked.get(activity.id) ?? activity.doneAt !== null);
    const set = (value: boolean | undefined) =>
      setTicked((now) => {
        const next = new Map(now);
        if (value === undefined) next.delete(activity.id);
        else next.set(activity.id, value);
        return next;
      });
    set(done);
    setError(null);
    onToggle(activity, done).catch((reason: unknown) => {
      set(undefined);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  async function add() {
    if (!onAdd || draft.trim() === '') return;
    const title = draft;
    setDraft('');
    setError(null);
    try {
      await onAdd(title);
    } catch (reason) {
      setDraft(title);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <View style={styles.list}>
      {activities.map((activity) => {
        const done = ticked.get(activity.id) ?? activity.doneAt !== null;
        const spent = spentMs.get(activity.id) ?? 0;
        const meta = [
          activity.estimateMinutes !== null &&
            t('activity.estimate', { time: formatDuration(activity.estimateMinutes * MINUTE) }),
          spent >= MINUTE && t('activity.spent', { time: formatDuration(spent) }),
        ].filter(Boolean);
        return (
          <View key={activity.id} style={styles.row}>
            <Pressable
              onPress={() => toggle(activity)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={activity.title}
              hitSlop={Spacing.two}
              style={[
                styles.circle,
                { borderColor: done ? theme.success : theme.textSecondary },
                done && { backgroundColor: theme.success },
              ]}>
              {done && <ThemedText style={[styles.tick, { color: theme.onTint }]}>✓</ThemedText>}
            </Pressable>
            <Pressable
              onPress={() => onOpen(activity)}
              accessibilityRole="button"
              accessibilityHint={t('activity.openHint')}
              style={({ pressed }) => [styles.grow, pressed && styles.pressed]}>
              <ThemedText
                style={done ? [styles.doneTitle, { color: theme.textSecondary }] : undefined}
                numberOfLines={2}>
                {activity.title}
              </ThemedText>
              {meta.length > 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {meta.join(' · ')}
                </ThemedText>
              )}
            </Pressable>
          </View>
        );
      })}

      {onAdd &&
        (adding ? (
          <TextField
            placeholder={t('activity.placeholder')}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            onBlur={() => draft.trim() === '' && setAdding(false)}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={200}
            autoFocus
          />
        ) : (
          <Pressable
            onPress={() => setAdding(true)}
            accessibilityRole="button"
            hitSlop={Spacing.two}
            style={styles.add}>
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              ＋ {t('activity.add')}
            </ThemedText>
          </Pressable>
        ))}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 44 },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { fontSize: 15, lineHeight: 18, fontWeight: 700 },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
  doneTitle: { textDecorationLine: 'line-through' },
  add: { alignSelf: 'flex-start', paddingVertical: Spacing.two },
});
