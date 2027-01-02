import { ActivityIndicator, StyleSheet } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useEnterKey } from '@/hooks/use-enter-key';
import { useTheme, useTokens } from '@/hooks/use-theme';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  /** 'danger' is red: deleting something. 'flashcards' is violet, like everything about them. */
  tone?: 'default' | 'danger' | 'flashcards';
  /** In the colours of a block of colour (see HeroBlock). */
  onHero?: boolean;
  disabled?: boolean;
  /** Shows a spinner instead of the title and blocks presses. */
  busy?: boolean;
  /**
   * 'small': a compact button beside other content (e.g. in a list row);
   * 'mini': for the many small actions that would otherwise be text links.
   */
  size?: 'normal' | 'small' | 'mini';
  /** Keeps the button as wide as its text inside a column, at this side. */
  align?: 'flex-start' | 'center' | 'flex-end';
  /** For a button that opens something below it: whether that is open. */
  expanded?: boolean;
  /** One of the app's icons, in front of the title. */
  icon?: AppIconName;
  /** An arrow after the title: the button that leads on to a session or page. */
  arrow?: boolean;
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
  arrow,
  onHero,
  enterKey,
  expanded,
  align,
}: ButtonProps) {
  const theme = useTheme();
  const { radius } = useTokens();
  const primary = variant === 'primary';
  const inactive = disabled || busy;
  // [fill, text] of a main and of a second-choice button.
  const [main, soft] = {
    default: [
      [theme.tint, theme.onTint],
      [theme.accent, theme.onAccent],
    ],
    danger: [
      [theme.danger, theme.onTint],
      [theme.dangerSoft, theme.danger],
    ],
    flashcards: [
      [theme.flashcards, theme.onFlashcards],
      [theme.flashcardsSoft, theme.onFlashcardsSoft],
    ],
  }[tone];
  const [fill, ink] = !primary ? soft : onHero ? [theme.heroButton, theme.onHeroButton] : main;
  const iconSize = size === 'normal' ? 20 : size === 'small' ? 18 : 16;

  return (
    <PressScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, expanded }}
      hitSlop={size === 'mini' ? Spacing.one : undefined}
      style={[
        styles.button,
        { borderRadius: radius.button },
        { backgroundColor: fill },
        (icon || arrow) && styles.withIcon,
        size === 'small' && styles.small,
        size === 'mini' && styles.mini,
        align && { alignSelf: align },
        inactive && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon && <AppIcon name={icon} size={iconSize} color={ink} />}
          <ThemedText
            style={[
              styles.text,
              size === 'small' && styles.smallText,
              size === 'mini' && styles.miniText,
              { color: ink },
            ]}>
            {title}
          </ThemedText>
          {arrow && <AppIcon name="arrow" size={iconSize} color={ink} />}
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
  text: { fontSize: 16, lineHeight: 24, fontWeight: 600, textAlign: 'center', flexShrink: 1 },
  small: { minHeight: 44, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  smallText: { fontSize: 15, lineHeight: 20 },
  mini: { minHeight: 38, paddingVertical: Spacing.one, paddingHorizontal: Spacing.three - 2 },
  miniText: { fontSize: 14, lineHeight: 20 },
  withIcon: { flexDirection: 'row', gap: Spacing.two },
  dimmed: { opacity: 0.5 },
});
