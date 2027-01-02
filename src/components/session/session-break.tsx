import { StyleSheet, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { SessionLayout } from '@/components/session/session-layout';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useSoundSetting } from '@/hooks/use-sound-setting';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';
import type { RoundKind } from '@/lib/long-session';

export const ROUND_ICONS: Record<RoundKind, AppIconName> = {
  cards: 'cards',
  lesson: 'lesson',
  weak: 'challenge',
  talk: 'chat',
  again: 'review',
  test: 'star',
};

export const ROUND_TITLES: Record<RoundKind, TextKey> = {
  cards: 'long.cards',
  lesson: 'long.lesson',
  weak: 'long.weak',
  talk: 'long.talk',
  again: 'long.again',
  test: 'long.test',
};

/**
 * The page before every round of a long session: how much of the time is
 * done, the rounds so far, and what comes next. A short break; the learner
 * goes on when ready, or ends the session here.
 */
export function SessionBreak({
  minutes,
  elapsedMs,
  done,
  next,
  error,
  onStart,
  onRetry,
  onEnd,
  onClose,
}: {
  /** The chosen length. */
  minutes: number;
  elapsedMs: number;
  done: readonly RoundKind[];
  /** The next round; null while it is being prepared. */
  next: { kind: RoundKind; title: string | null } | null;
  error: string | null;
  onStart: () => void;
  onRetry: () => void;
  /** Ends the session with its summary (offered once a round is done). */
  onEnd: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { sound, toggleSound } = useSoundSetting();
  const progress = Math.min(1, elapsedMs / (minutes * 60_000));
  return (
    <SessionLayout
      progress={progress}
      sound={sound}
      onToggleSound={toggleSound}
      onClose={onClose}
      footer={
        <>
          {error ? (
            <Button title={t('daily.retry')} onPress={onRetry} />
          ) : (
            <Button
              title={t(done.length === 0 ? 'daily.start' : 'long.nextRound')}
              onPress={onStart}
              busy={next === null}
              enterKey
            />
          )}
          {done.length > 0 && <Button title={t('long.endHere')} variant="secondary" onPress={onEnd} />}
        </>
      }>
      {done.length > 0 ? (
        <>
          <ThemedText type="subtitle" style={styles.centerText}>
            {t('long.break')}
          </ThemedText>
          <View style={styles.time}>
            <ThemedText themeColor="textSecondary" style={styles.centerText}>
              {t('long.timeDone', { done: formatDuration(elapsedMs), total: formatDuration(minutes * 60_000) })}
            </ThemedText>
            <ProgressBar value={progress} />
          </View>
          <RoundsDone done={done} />
        </>
      ) : (
        <>
          <ThemedText type="subtitle" style={styles.centerText}>
            {t('long.title', { n: minutes })}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.centerText}>
            {t('long.intro')}
          </ThemedText>
        </>
      )}

      {error ? (
        <ThemedText style={[styles.centerText, { color: theme.danger }]}>{error}</ThemedText>
      ) : next ? (
        <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
          <ThemedText type="small" themeColor="textSecondary">
            {t(next.kind === 'test' ? 'long.last' : done.length === 0 ? 'long.first' : 'long.next')}
          </ThemedText>
          <AppIcon name={ROUND_ICONS[next.kind]} size={40} />
          <ThemedText style={[styles.title, styles.centerText]}>{t(ROUND_TITLES[next.kind])}</ThemedText>
          {next.title && (
            <ThemedText themeColor="textSecondary" style={styles.centerText}>
              {next.title}
            </ThemedText>
          )}
        </ThemedView>
      ) : (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('long.preparing')}
        </ThemedText>
      )}
    </SessionLayout>
  );
}

/** A row of the rounds done, each as its icon with a tick. */
export function RoundsDone({ done }: { done: readonly RoundKind[] }) {
  const { t } = useT();
  return (
    <View style={styles.rounds}>
      {done.map((kind, i) => (
        <ThemedView
          key={i}
          type="successSoft"
          style={styles.round}
          accessible
          accessibilityLabel={`${t(ROUND_TITLES[kind])} ✓`}>
          <AppIcon name={ROUND_ICONS[kind]} size={22} />
          <ThemedText type="smallBold" themeColor="success">
            ✓
          </ThemedText>
        </ThemedView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centerText: { textAlign: 'center' },
  time: { gap: Spacing.two },
  card: { borderRadius: Radius.sheet, padding: Spacing.four, gap: Spacing.two, alignItems: 'center' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: 600 },
  rounds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  round: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 999,
  },
});
