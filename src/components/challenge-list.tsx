import { useCallback, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { GoalCelebration } from '@/components/goal-celebration';
import { IconTile } from '@/components/icon-tile';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import {
  claimChallenge,
  isReady,
  loadChallenges,
  lookOf,
  progressText,
  share,
  titleNumber,
  type Challenge,
} from '@/lib/challenges';
import { useT } from '@/lib/i18n';

type Props = {
  /** Show at most this many (the first ones in screen order); all when not set. */
  limit?: number;
  /** Today's and this week's under their own headings. */
  grouped?: boolean;
  /** Called after a reward was collected, e.g. to update the ruby total. */
  onCollected?: () => void;
  /** Called once the list is loaded, with all challenges (e.g. to count ready ones). */
  onLoaded?: (list: Challenge[]) => void;
};

/**
 * The challenges with their progress. A reached one shows a "Collect"
 * button; collecting asks the database for the reward (it checks the
 * target again), then a ruby pops up with the number of rubies.
 */
export function ChallengeList({ limit, grouped, onCollected, onLoaded }: Props) {
  const { t } = useT();
  const theme = useTheme();
  // Changing the version reloads the list (after collecting).
  const [version, setVersion] = useState(0);
  const load = useCallback(
    () =>
      loadChallenges().then(
        (data) => {
          onLoaded?.(data);
          return { data, error: null };
        },
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // version is not read inside, but a new one must reload the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onLoaded, version],
  );
  const { data: list, error } = useFocusQuery(load);
  const [busy, setBusy] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [reward, setReward] = useState<{ rubies: number; title: string } | null>(null);
  const endReward = useCallback(() => setReward(null), []);

  async function collect(c: Challenge) {
    setBusy(c.key);
    setClaimError(null);
    try {
      const rubies = await claimChallenge(c.key);
      setReward({ rubies, title: t(lookOf(c).title, { n: titleNumber(c) }) });
      setVersion((v) => v + 1);
      onCollected?.();
    } catch (reason: unknown) {
      setClaimError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>;
  if (!list) return null;

  const shown = limit ? list.slice(0, limit) : list;
  const row = (c: Challenge) => (
    <ChallengeRow key={c.key} challenge={c} busy={busy === c.key} onCollect={() => collect(c)} />
  );

  return (
    <View style={styles.list}>
      {grouped
        ? (['day', 'week'] as const).map((period) => (
            <View key={period} style={styles.list}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {period === 'day' ? t('challenge.today') : t('challenge.week')}
              </ThemedText>
              {shown.filter((c) => c.period === period).map(row)}
            </View>
          ))
        : shown.map(row)}
      {claimError && <ThemedText style={{ color: theme.danger }}>{claimError}</ThemedText>}
      {/* A modal sits above everything, wherever this list is on the page. */}
      <Modal visible={reward !== null} transparent animationType="none" onRequestClose={endReward}>
        {reward && (
          <GoalCelebration
            streak={null}
            icon="ruby"
            title={t('challenge.reward', { n: reward.rubies })}
            detail={reward.title}
            onDone={endReward}
          />
        )}
      </Modal>
    </View>
  );
}

/** One challenge: icon, title, progress bar and the reward or Collect button. */
export function ChallengeRow({
  challenge: c,
  busy,
  onCollect,
}: {
  challenge: Challenge;
  busy: boolean;
  onCollect: () => void;
}) {
  const { t } = useT();
  const look = lookOf(c);
  const ready = isReady(c);
  return (
    <ThemedView type="backgroundElement" style={[styles.row, c.claimed && styles.claimed]}>
      <IconTile icon={look.icon} size={44} background={ready ? 'successSoft' : 'tintSoft'} />
      <View style={styles.body}>
        <ThemedText style={styles.title} numberOfLines={2}>
          {t(look.title, { n: titleNumber(c) })}
        </ThemedText>
        {!c.claimed && (
          <>
            <ProgressBar value={share(c)} />
            <ThemedText type="small" themeColor="textSecondary">
              {progressText(c)}
            </ThemedText>
          </>
        )}
      </View>
      {ready ? (
        <Button
          title={`${t('challenge.collect')} +${c.rubies}`}
          icon="ruby"
          size="small"
          tone="success"
          onPress={onCollect}
          busy={busy}
        />
      ) : (
        <View style={styles.reward}>
          {c.claimed ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('challenge.collected')} ✓
            </ThemedText>
          ) : (
            <>
              <AppIcon name="ruby" size={18} />
              <ThemedText type="smallBold">+{c.rubies}</ThemedText>
            </>
          )}
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  claimed: { opacity: 0.6 },
  body: { flex: 1, gap: Spacing.one },
  title: { fontSize: 15, lineHeight: 21, fontWeight: 600 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
