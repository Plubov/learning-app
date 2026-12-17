import { ActivityIndicator, StyleSheet } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { mixColors, raised, Radius, Spacing } from '@/constants/theme';
import { useEnterKey } from '@/hooks/use-enter-key';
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
  /** One of the app's icons, in front of the title. */
  icon?: AppIconName;
  /** On the web, Enter presses it too (the main "Continue" of a page). */
  enterKey?: boolean;
};

/** Lets Enter press the button (only rendered when asked for, see useEnterKey). */
function EnterKey({ onPress, enabled }: { onPress: () => void; enabled: boolean }) {
  useEnterKey(onPress, enabled);
  return null;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  tone = 'default',
  disabled,
  busy,
  size = 'normal',
  icon,
  enterKey,
}: ButtonProps) {
  const theme = useTheme();
  const { radius } = useTokens();
  const primary = variant === 'primary';
  const inactive = disabled || busy;
  const color = tone === 'default' ? theme.tint : theme[tone];
  // A secondary button is the tone's soft colour with its text in the tone,
  // and its raised edge a deeper soft shade.
  const soft = tone === 'default' ? theme.tintSoft : theme[`${tone}Soft`];
  const softEdge = mixColors(soft, color, 0.3);

  return (
    <PressScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={[
        styles.button,
        { borderRadius: radius.button },
        primary ? { backgroundColor: color } : { backgroundColor: soft },
        !inactive && (primary ? raised(color) : raised(soft, softEdge)),
        icon && styles.withIcon,
        size === 'small' && styles.small,
        inactive && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? theme.onTint : theme.text} />
      ) : (
        <>
          {icon && <AppIcon name={icon} size={size === 'small' ? 18 : 22} />}
          <ThemedText
            style={[
              styles.text,
              size === 'small' && styles.smallText,
              { color: primary ? theme.onTint : color },
            ]}>
            {title}
          </ThemedText>
        </>
      )}
      {enterKey && <EnterKey onPress={onPress} enabled={!inactive} />}
    </PressScale>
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
  text: { fontSize: 17, lineHeight: 24, fontWeight: 700 },
  small: { minHeight: 40, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  smallText: { fontSize: 14, lineHeight: 20 },
  withIcon: { flexDirection: 'row', gap: Spacing.two },
  dimmed: { opacity: 0.5 },
});
