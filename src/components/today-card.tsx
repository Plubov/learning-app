import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { IconTile } from '@/components/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { MAX_TODAY, type TodayEntry } from '@/lib/today';

/** What the card's buttons do; the Focus tab saves, the preview only pretends. */
export type TodayActions = {
  /** Ticks an activity off (or back). */
  toggle: (entry: TodayEntry, done: boolean) => Promise<void>;
  /** ▶: the timer for an activity, the lesson itself for a lesson. */
  start: (entry: TodayEntry) => void;
  plan: () => void;
  carryOver: () => Promise<void>;
};

/**
 * "Today" at the top of the Focus tab: the up to five activities and
 * lessons planned for today, each with a coloured tile (blue for a
 * lesson, sage for an activity), ▶ and a circle to tick it off (lessons
 * tick themselves when one is finished). Without a plan it offers to
 * plan the day, and to carry over what stayed open on earlier days.
 */
export function TodayCard({
  list,
  leftOver,
  actions,
}: {
  list: TodayEntry[];
  leftOver: TodayEntry[];
  actions: TodayActions;
}) {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const [ticked, setTicked] = useState<Map<string, boolean>>(new Map());
  const [carrying, setCarrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDone = (entry: TodayEntry) => ticked.get(entry.id) ?? entry.done;
  const done = list.filter(isDone).length;
  const allDone = list.length > 0 && done === list.length;

  function toggle(entry: TodayEntry) {
    const next = !isDone(entry);
    const set = (value: boolean | undefined) =>
      setTicked((now) => {
        const copy = new Map(now);
        if (value === undefined) copy.delete(entry.id);
        else copy.set(entry.id, value);
        return copy;
      });
    set(next);
    setError(null);
    actions.toggle(entry, next).catch((reason: unknown) => {
      set(undefined);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  async function carry() {
    setCarrying(true);
    setError(null);
    try {
      await actions.carryOver();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setCarrying(false);
    }
  }

  return (
    <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <AppIcon name="daily" size={26} />
          <ThemedText style={styles.title}>{t('today.title')}</ThemedText>
        </View>
        {list.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {t('today.count', { done, total: list.length })}
          </ThemedText>
        )}
      </View>

      {list.length === 0 && (
        <ThemedText themeColor="textSecondary">{t('today.empty', { n: MAX_TODAY })}</ThemedText>
      )}

      {list.map((entry) => {
        const entryDone = isDone(entry);
        const canStart = !entryDone && (entry.kind === 'activity' || entry.lessonId !== null);
        return (
          <ThemedView
            key={`${entry.kind}-${entry.id}`}
            type="background"
            style={[styles.row, entryDone && styles.doneRow]}>
            <IconTile icon={entry.kind === 'lesson' ? 'lesson' : 'focus'} background="icon" size={40} />
            <View style={styles.grow}>
              <ThemedText
                numberOfLines={2}
                style={entryDone ? [styles.doneTitle, { color: theme.textSecondary }] : undefined}>
                {entry.kind === 'lesson' ? t('today.lesson', { title: entry.title }) : entry.title}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {entry.project}
              </ThemedText>
            </View>
            {canStart && (
              <PressScale
                onPress={() => actions.start(entry)}
                accessibilityRole="button"
                accessibilityLabel={t('activity.start', { title: entry.title })}
                hitSlop={Spacing.one}
                style={[styles.play, { backgroundColor: theme.tint }]}>
                <ThemedText style={[styles.playIcon, { color: theme.onTint }]}>▶</ThemedText>
              </PressScale>
            )}
            {entry.kind === 'activity' ? (
              <Pressable
                onPress={() => toggle(entry)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: entryDone }}
                accessibilityLabel={entry.title}
                hitSlop={Spacing.two}
                style={[
                  styles.circle,
                  { borderColor: entryDone ? theme.success : theme.textSecondary },
                  entryDone && { backgroundColor: theme.success },
                ]}>
                {entryDone && <ThemedText style={[styles.tick, { color: theme.onTint }]}>✓</ThemedText>}
              </Pressable>
            ) : (
              // A lesson ticks itself when it is finished.
              entryDone && (
                <View style={[styles.circle, { backgroundColor: theme.success, borderColor: theme.success }]}>
                  <ThemedText style={[styles.tick, { color: theme.onTint }]}>✓</ThemedText>
                </View>
              )
            )}
          </ThemedView>
        );
      })}

      {allDone && (
        <ThemedView type="successSoft" style={styles.allDone}>
          <ThemedText type="smallBold" style={{ color: theme.success }}>
            🎉 {t('today.allDone')}
          </ThemedText>
        </ThemedView>
      )}

      {list.length === 0 && leftOver.length > 0 && (
        <Button
          title={t('today.carryOver', { n: Math.min(leftOver.length, MAX_TODAY) })}
          onPress={carry}
          busy={carrying}
        />
      )}
      <Button
        title={list.length === 0 ? t('today.plan') : t('today.change')}
        variant={list.length === 0 && leftOver.length === 0 ? 'primary' : 'secondary'}
        size={list.length === 0 ? 'normal' : 'small'}
        onPress={actions.plan}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.sheet, padding: Spacing.three, gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { fontSize: 20, lineHeight: 28, fontWeight: 700 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: Radius.card,
  },
  doneRow: { opacity: 0.75 },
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
  doneTitle: { textDecorationLine: 'line-through' },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  playIcon: { fontSize: 15, lineHeight: 18, marginLeft: 2 },
  allDone: { borderRadius: Radius.card, padding: Spacing.three, alignItems: 'center' },
});
