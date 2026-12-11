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
  /** 'small': a compact button beside other content (e.g. in a list row). */
  size?: 'normal' | 'small';
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  tone = 'default',
  disabled,
  busy,
  size = 'normal',
}: ButtonProps) {
  const theme = useTheme();
  const { radius } = useTokens();
  const primary = variant === 'primary';
  const inactive = disabled || busy;
  const color = tone === 'default' ? theme.tint : theme[tone];
  // A secondary button is the tone's soft colour with its text in the tone.
  const soft = tone === 'default' ? theme.tintSoft : theme[`${tone}Soft`];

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
          : { backgroundColor: soft },
        size === 'small' && styles.small,
        (inactive || pressed) && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? theme.onTint : theme.text} />
      ) : (
        <ThemedText
          style={[styles.text, size === 'small' && styles.smallText, { color: primary ? theme.onTint : color }]}>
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
  small: { minHeight: 40, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  smallText: { fontSize: 14, lineHeight: 20 },
  dimmed: { opacity: 0.5 },
});
