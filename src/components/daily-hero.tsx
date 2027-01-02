import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { BigNumber } from '@/components/hero-block';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DailyPlan } from '@/lib/daily-session';
import { useT } from '@/lib/i18n';

/**
 * The daily session in Home's block of colour: how long it takes in big
 * numbers, what is in it (flashcards, then the lesson), and the button that
 * starts it. When nothing is due, a short note instead.
 */
export function DailyHero({ plan }: { plan: DailyPlan | null }) {
  const theme = useTheme();
  const { t } = useT();
  if (!plan) return <ThemedText style={[styles.note, { color: theme.onHero }]}>{t('daily.allDone')}</ThemedText>;

  const part = plan.part;
  const cards =
    plan.cards === 0 ? null : plan.cards === 1 ? t('daily.flashcard') : t('daily.flashcards', { n: plan.cards });
  const next = !part
    ? null
    : part.kind === 'stop'
      ? t('daily.nextStop')
      : t('common.lessonTitle', { n: part.position, title: part.title });
  return (
    <>
      <View style={styles.text}>
        <ThemedText style={{ color: theme.heroMuted, fontWeight: 500 }}>{t('daily.title')}</ThemedText>
        <BigNumber value={String(plan.minutes)} unit={t('daily.minUnit')} size={104} />
        <ThemedText style={[styles.what, { color: theme.onHero }]} numberOfLines={3}>
          {cards && next ? t('daily.then', { cards, next }) : (next ?? cards)}
        </ThemedText>
      </View>
      <Button title={t('daily.start')} onPress={() => router.push('/daily')} arrow onHero />
    </>
  );
}

const styles = StyleSheet.create({
  text: { gap: Spacing.three },
  what: { maxWidth: 320 },
  note: { fontSize: 20, lineHeight: 28, fontWeight: 500 },
});
