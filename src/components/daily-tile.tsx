import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { glow, HeroChip, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DailyPlan } from '@/lib/daily-session';
import { useT } from '@/lib/i18n';

/**
 * The daily session, Home's main button: how long it takes and what is in
 * it (flashcards, the lesson), then "Start". When nothing is due, a short
 * note instead.
 */
export function DailyTile({ plan }: { plan: DailyPlan | null }) {
  const theme = useTheme();
  const { t } = useT();
  const part = plan?.part ?? null;
  return (
    <View style={[styles.hero, { backgroundColor: theme.hero }, glow(theme.hero)]}>
      <View style={styles.labelRow}>
        <AppIcon name="daily" size={22} />
        <ThemedText style={[styles.heroLabel, { color: theme.onHero }]}>{t('daily.title')}</ThemedText>
      </View>
      {plan ? (
        <>
          <ThemedText style={[styles.heroTitle, { color: theme.onHero }]}>
            {t('daily.min', { n: plan.minutes })}
          </ThemedText>
          <View style={styles.chips}>
            {plan.cards > 0 && (
              <View style={styles.heroChip}>
                <AppIcon name="cards" size={18} />
                <ThemedText type="smallBold" style={{ color: theme.onHero }}>
                  {plan.cards === 1 ? t('daily.card') : t('daily.cards', { n: plan.cards })}
                </ThemedText>
              </View>
            )}
            {part && (
              <View style={styles.heroChip}>
                <AppIcon name={part.kind === 'stop' ? 'review' : 'lesson'} size={18} />
                <ThemedText
                  type="smallBold"
                  style={[styles.shrink, { color: theme.onHero }]}
                  numberOfLines={1}>
                  {part.kind === 'stop' ? t('daily.stop') : t('daily.lesson', { n: part.position })}
                </ThemedText>
              </View>
            )}
          </View>
          {part && (
            <ThemedText type="small" style={{ color: theme.onHero }} numberOfLines={2}>
              {part.kind === 'stop'
                ? `${part.courseTitle} · ${t('stop.lessons', { n: part.upTo })}`
                : `${part.courseTitle} · ${part.title}`}
            </ThemedText>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/daily')}
            style={({ pressed }) => [
              styles.heroButton,
              { backgroundColor: theme.tintSoft },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={[styles.heroButtonText, { color: theme.tint }]}>
              {t('daily.start')} ›
            </ThemedText>
          </Pressable>
        </>
      ) : (
        <ThemedText style={{ color: theme.onHero }}>{t('daily.allDone')}</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.four, borderRadius: Radius.sheet, gap: Spacing.two },
  shrink: { flexShrink: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  heroLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    opacity: 0.9,
  },
  heroTitle: { fontSize: 24, lineHeight: 32, fontWeight: 700 },
  heroButton: {
    marginTop: Spacing.two,
    borderRadius: Radius.button,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: '100%',
    backgroundColor: HeroChip,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  heroButtonText: { fontSize: 17, lineHeight: 24, fontWeight: 600 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  pressed: { opacity: 0.8 },
});
