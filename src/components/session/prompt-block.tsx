import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { HeroBlock } from '@/components/hero-block';
import { PressScale } from '@/components/press-scale';
import { TapText } from '@/components/session/tap-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/** A single word stands very large; a longer text gets smaller, so it still fits. */
function textSize(text: string): number {
  if (text.length <= 5) return 76;
  if (text.length <= 10) return 48;
  if (text.length <= 24) return 34;
  return 24;
}

/**
 * What a question is about, in the page's block of colour: a small line
 * that says what to do, the word or sentence below it, and a button to
 * hear it.
 */
export function PromptBlock({
  instruction,
  text,
  onListen,
  children,
}: {
  instruction: string;
  text?: string;
  onListen?: () => void;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useT();
  const size = textSize(text ?? '');
  return (
    <HeroBlock style={styles.block}>
      <ThemedText style={{ color: theme.heroMuted, fontWeight: 500 }}>{instruction}</ThemedText>
      {text !== undefined && (
        <TapText
          text={text}
          style={{ color: theme.onHero, fontSize: size, lineHeight: size * 1.25, fontWeight: 500 }}
        />
      )}
      {children}
      {onListen && (
        <View style={styles.row}>
          <PressScale
            onPress={onListen}
            accessibilityRole="button"
            accessibilityLabel={t('ex.playAgain')}
            style={[styles.listen, { backgroundColor: theme.heroButton }]}>
            <AppIcon name="sound" size={34} color={theme.onHeroButton} />
          </PressScale>
        </View>
      )}
    </HeroBlock>
  );
}

const styles = StyleSheet.create({
  block: { minHeight: 190, justifyContent: 'center', gap: Spacing.two },
  row: { flexDirection: 'row', marginTop: Spacing.one },
  listen: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
});
