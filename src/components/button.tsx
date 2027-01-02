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
  /** 'danger' is red: deleting something. */
  tone?: 'default' | 'danger';
  /** In the colours of a block of colour (see HeroBlock). */
  onHero?: boolean;
  disabled?: boolean;
  /** Shows a spinner instead of the title and blocks presses. */
  busy?: boolean;
  /** 'small': a compact button beside other content (e.g. in a list row). */
  size?: 'normal' | 'small';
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
}: ButtonProps) {
  const theme = useTheme();
  const { radius } = useTokens();
  const primary = variant === 'primary';
  const inactive = disabled || busy;
  const color = onHero ? theme.heroButton : tone === 'danger' ? theme.danger : theme.tint;
  const soft = tone === 'danger' ? theme.dangerSoft : theme.tintSoft;
  // A second-choice button is a soft fill with the text in the button's colour.
  const ink = primary ? (onHero ? theme.onHeroButton : theme.onTint) : color;

  return (
    <PressScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={[
        styles.button,
        { borderRadius: radius.button },
        primary ? { backgroundColor: color } : { backgroundColor: soft },
        (icon || arrow) && styles.withIcon,
        size === 'small' && styles.small,
        inactive && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon && <AppIcon name={icon} size={size === 'small' ? 18 : 20} color={ink} />}
          <ThemedText
            style={[
              styles.text,
              size === 'small' && styles.smallText,
              { color: ink },
            ]}>
            {title}
          </ThemedText>
          {arrow && <AppIcon name="arrow" size={size === 'small' ? 18 : 20} color={ink} />}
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
  text: { fontSize: 16, lineHeight: 24, fontWeight: 500, textAlign: 'center', flexShrink: 1 },
  small: { minHeight: 44, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  smallText: { fontSize: 15, lineHeight: 20 },
  withIcon: { flexDirection: 'row', gap: Spacing.two },
  dimmed: { opacity: 0.5 },
});
