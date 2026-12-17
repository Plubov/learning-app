import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { IconTile } from '@/components/icon-tile';
import { Appear } from '@/components/session/motion';
import { ThemedText } from '@/components/themed-text';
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
 * rises from the bottom with the verdict, the right answer if needed, a
 * short explanation and the button to go on.
 */
export function FeedbackBar({ correct, title, answer, explanation, buttonTitle, onContinue, extra }: Props) {
  const theme = useTheme();
  const { radius, cardShadow } = useTokens();
  const { t } = useT();
  const color = correct ? theme.success : theme.danger;
  return (
    <Appear>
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
    </Appear>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three + Spacing.one, borderRadius: Radius.sheet, gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { flexShrink: 1, fontSize: 20, lineHeight: 28, fontWeight: 600 },
});
