import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { IconTile } from '@/components/icon-tile';
import { fadeIn, flipUp, tiltUp } from '@/components/session/flair';
import { ThemedText } from '@/components/themed-text';
import { EASE_OUT } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

type Props = {
  correct: boolean;
  /** "Correct!", "Nice!", ... or the line for a wrong answer. */
  title: string;
  /** The right answer, shown after a wrong one. */
  answer?: string;
  explanation?: string;
  buttonTitle: string;
  onContinue: () => void;
  /** Small links under the explanation ("My answer was right", "Teach me again"). */
  extra?: ReactNode;
};

/**
 * What the learner sees right after answering: a green or red panel that
 * swings up from the bottom in 3D (a right answer with a little overshoot, a
 * wrong one only tilts in; both under 400 ms, the button works at once) with the verdict, the right answer if needed, a
 * short explanation and the button to go on.
 */
export function FeedbackBar({ correct, title, answer, explanation, buttonTitle, onContinue, extra }: Props) {
  const theme = useTheme();
  const { radius, cardShadow } = useTokens();
  const { t } = useT();
  const reduced = useReducedMotion();
  const color = correct ? theme.success : theme.danger;
  return (
    <Animated.View
      style={{
        animationName: reduced ? fadeIn : correct ? flipUp : tiltUp,
        animationDuration: reduced ? 200 : correct ? 380 : 260,
        animationTimingFunction: easeOut,
        animationFillMode: 'both',
      }}>
      <View
        style={[styles.panel, cardShadow, { backgroundColor: theme.backgroundElement, borderRadius: radius.sheet }]}
        accessibilityLiveRegion="polite">
        <View style={styles.head}>
          <IconTile
            label={correct ? '✓' : '✕'}
            background={correct ? 'successSoft' : 'dangerSoft'}
            color={correct ? 'success' : 'danger'}
            size={40}
            round
          />
          <ThemedText style={[styles.title, { color }]}>{title}</ThemedText>
        </View>
        {answer !== undefined && (
          <ThemedText>
            <ThemedText type="smallBold" style={{ color }}>
              {t('feedback.answer')}{' '}
            </ThemedText>
            {answer}
          </ThemedText>
        )}
        {explanation !== undefined && explanation !== '' && (
          <ThemedText type="small" themeColor="textSecondary">
            {explanation}
          </ThemedText>
        )}
        {extra}
        <Button title={buttonTitle} tone={correct ? 'success' : 'danger'} onPress={onContinue} enterKey />
      </View>
    </Animated.View>
  );
}

const easeOut = cubicBezier(...EASE_OUT);

const styles = StyleSheet.create({
  panel: { padding: Spacing.three + Spacing.one, borderRadius: Radius.sheet, gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { flexShrink: 1, fontSize: 20, lineHeight: 28, fontWeight: 600 },
});
