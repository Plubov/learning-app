import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  const primary = variant === 'primary';
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: tone === 'default' ? theme.tint : theme[tone] }
          : { borderWidth: 1.5, borderColor: theme.border, backgroundColor: theme.backgroundElement },
        (inactive || pressed) && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? theme.onTint : theme.text} />
      ) : (
        <ThemedText style={primary ? [styles.primaryText, { color: theme.onTint }] : styles.secondaryText}>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.button,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
  },
  primaryText: { fontWeight: 500 },
  secondaryText: { fontWeight: 500 },
  dimmed: { opacity: 0.5 },
});
