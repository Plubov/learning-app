import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { glow, Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  /**
   * Colour of a primary button: green after a right answer, red after a
   * wrong one, violet for flashcards.
   */
  tone?: 'default' | 'success' | 'danger' | 'flashcards';
  disabled?: boolean;
  /** Shows a spinner instead of the title and blocks presses. */
  busy?: boolean;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  tone = 'default',
  disabled,
  busy,
}: ButtonProps) {
  const theme = useTheme();
  const { radius } = useTokens();
  const primary = variant === 'primary';
  const inactive = disabled || busy;
  const color = tone === 'default' ? theme.tint : theme[tone];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { borderRadius: radius.button },
        primary
          ? [{ backgroundColor: color }, !inactive && glow(color)]
          : { backgroundColor: theme.tintSoft },
        (inactive || pressed) && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? theme.onTint : theme.text} />
      ) : (
        <ThemedText style={[styles.text, { color: primary ? theme.onTint : theme.tint }]}>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.button,
    minHeight: 52,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 16, lineHeight: 24, fontWeight: 600 },
  dimmed: { opacity: 0.5 },
});
