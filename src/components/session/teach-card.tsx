import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { TapParts, TapText, useGlossActive } from '@/components/session/tap-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import type { TeachUnit } from '@/lib/lesson-flow';

/**
 * A new item, introduced on its own page. A word looks like a flashcard:
 * the word large, its meaning under it. An idea (grammar, a concept) has a
 * headline and one sentence. Both end with an example sentence, which the
 * exercises right after it ask the learner to use. The example is read
 * aloud only when tapped (`onExample`), not with the rest of the page.
 */
export function TeachCard({
  unit,
  onListen,
  onExample,
}: {
  unit: TeachUnit;
  onListen?: () => void;
  onExample?: () => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  const word = unit.style === 'word';
  const tappable = useGlossActive();
  const sentence = (secondary: boolean) => (
    <TapParts
      parts={unit.parts}
      style={[styles.line, secondary && { color: theme.textSecondary }]}
      targetStyle={[styles.target, { color: theme.tint }]}
    />
  );
  return (
    <>
      <ThemedText type="smallBold" style={{ color: theme.tint }}>
        {word ? t('flow.new') : t('flow.newIdea')}
      </ThemedText>
      <ThemedView type="backgroundElement" style={styles.card}>
        {word ? (
          <>
            <ThemedText style={[styles.term, { color: theme.tint }]}>{unit.term}</ThemedText>
            <ThemedText style={styles.meaning}>{unit.meaning}</ThemedText>
            {unit.parts.length > 0 && sentence(true)}
          </>
        ) : (
          <>
            <ThemedText style={styles.title}>{unit.title}</ThemedText>
            {sentence(false)}
            <View style={[styles.pattern, { backgroundColor: theme.tintSoft }]}>
              <ThemedText style={[styles.patternTerm, { color: theme.tint }]}>{unit.term}</ThemedText>
              <ThemedText themeColor="textSecondary">{unit.meaning}</ThemedText>
            </View>
          </>
        )}
        {unit.example &&
          (tappable ? (
            // Words can be tapped for their translation, so only the label
            // reads the example (a button must not hold other buttons).
            <View style={[styles.example, { backgroundColor: theme.tintSoft }]}>
              <PressScale
                onPress={onExample}
                disabled={!onExample}
                accessibilityRole={onExample ? 'button' : undefined}
                accessibilityLabel={onExample ? `${t('flow.example')}, ${t('common.readAloud')}` : undefined}
                hitSlop={Spacing.two}
                style={[styles.exampleLabel]}>
                <View style={styles.exampleHead}>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {t('flow.example')}
                  </ThemedText>
                  {onExample && <AppIcon name="sound" size={18} color={theme.textSecondary} />}
                </View>
              </PressScale>
              <TapText text={unit.example.text} style={styles.exampleText} />
              {unit.example.note !== '' && (
                <ThemedText themeColor="textSecondary">{unit.example.note}</ThemedText>
              )}
            </View>
          ) : (
            <PressScale
              onPress={onExample}
              disabled={!onExample}
              accessibilityRole={onExample ? 'button' : undefined}
              accessibilityLabel={onExample ? `${t('flow.example')}, ${t('common.readAloud')}` : undefined}
              style={[
                styles.example,
                {
                  backgroundColor: theme.tintSoft,
                },
              ]}>
              <View style={styles.exampleHead}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t('flow.example')}
                </ThemedText>
                {onExample && <AppIcon name="sound" size={18} color={theme.textSecondary} />}
              </View>
              <ThemedText style={styles.exampleText}>{unit.example.text}</ThemedText>
              {unit.example.note !== '' && (
                <ThemedText themeColor="textSecondary">{unit.example.note}</ThemedText>
              )}
            </PressScale>
          ))}
        {onListen && (
          <Pressable
            onPress={onListen}
            accessibilityRole="button"
            accessibilityLabel={t('common.readAloud')}
            hitSlop={Spacing.two}
            style={styles.listen}>
            <AppIcon name="sound" size={28} />
          </Pressable>
        )}
      </ThemedView>
    </>
  );
}

/** The start of a part of the lesson: the repetition, or the final test. */
export function PhaseCard({ phase }: { phase: 'practice' | 'test' }) {
  const { t } = useT();
  return (
    <View style={styles.phase}>
      <AppIcon name={phase === 'practice' ? 'review' : 'flag'} size={56} />
      <ThemedText style={styles.phaseTitle}>
        {phase === 'practice' ? t('flow.practiceTitle') : t('flow.testTitle')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.phaseText}>
        {phase === 'practice' ? t('flow.practiceText') : t('flow.testText')}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    borderRadius: Radius.sheet,
    gap: Spacing.three,
    minHeight: 200,
  },
  term: { fontSize: 52, lineHeight: 66, fontWeight: 600 },
  meaning: { fontSize: 22, lineHeight: 32 },
  title: { fontSize: 26, lineHeight: 34, fontWeight: 600 },
  line: { fontSize: 18, lineHeight: 27 },
  target: { fontWeight: 600 },
  pattern: {
    padding: Spacing.three,
    borderRadius: Radius.control,
    gap: Spacing.half,
  },
  patternTerm: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
  example: {
    padding: Spacing.three,
    borderRadius: Radius.control,
    gap: Spacing.one,
  },
  exampleText: { fontSize: 22, lineHeight: 32, fontWeight: 600 },
  exampleHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  exampleLabel: { alignSelf: 'flex-start' },
  listen: { alignSelf: 'flex-start' },
  phase: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.six,
  },
  phaseTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: 600,
    textAlign: 'center',
  },
  phaseText: { fontSize: 18, lineHeight: 27, textAlign: 'center' },
});
