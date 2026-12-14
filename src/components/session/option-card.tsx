import { useEffect } from 'react';
import { Animated, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { IconTile } from '@/components/icon-tile';
import { usePop, useShake } from '@/components/session/motion';
import { ThemedText } from '@/components/themed-text';
import { glow, Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'done';

type Props = {
  label: string;
  state: OptionState;
  onPress: () => void;
  disabled?: boolean;
  /** Smaller, for word tiles. */
  compact?: boolean;
  /**
   * A letter (A, B, C ...) in a small tile in front of the answer; it turns
   * into ✓ or ✕ once the answer is checked. Off when not given.
   */
  marker?: string;
  /** Held up while being dragged: solid, a little larger, with a shadow. */
  lifted?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * A tappable answer: an option of a multiple-choice question, one side of a
 * pair, or a word tile. White on a soft shadow; filled green when chosen;
 * green or red edge once checked. It bounces when it turns out right and
 * shakes when it turns out wrong.
 */
export function OptionCard({ label, state, onPress, disabled, compact, marker, lifted, style }: Props) {
  const theme = useTheme();
  const { radius, cardShadow } = useTokens();
  const { scale, pop } = usePop();
  const { offset, shake } = useShake();

  useEffect(() => {
    if (state === 'correct') pop();
    if (state === 'wrong') shake();
    // Runs when the state changes; pop and shake only start an animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const colors = {
    idle: [{ borderColor: 'transparent', backgroundColor: theme.backgroundElement }, cardShadow],
    // Filled: "my choice". It never looks like "right" (light with a green edge).
    selected: [{ borderColor: theme.tint, backgroundColor: theme.tint }, glow(theme.tint)],
    correct: { borderColor: theme.success, backgroundColor: theme.successSoft },
    wrong: { borderColor: theme.danger, backgroundColor: theme.dangerSoft },
    done: { borderColor: 'transparent', backgroundColor: theme.backgroundElement },
  }[state];

  const tile =
    state === 'correct'
      ? { label: '✓', background: 'success' as const, color: 'onTint' as const }
      : state === 'wrong'
        ? { label: '✕', background: 'danger' as const, color: 'onTint' as const }
        : { label: marker ?? '', background: 'tintSoft' as const, color: 'tint' as const };

  return (
    <Animated.View style={[{ transform: [{ scale }, { translateX: offset }] }, style]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ selected: state === 'selected', disabled }}
        style={({ pressed }) => [
          compact ? styles.tile : styles.card,
          { borderRadius: compact ? radius.control : radius.card },
          colors,
          state === 'done' && styles.faded,
          pressed && !lifted && styles.pressed,
          lifted && [styles.lifted, glow(theme.tint)],
        ]}>
        {marker !== undefined && !compact && (
          <IconTile label={tile.label} background={tile.background} color={tile.color} size={34} />
        )}
        <ThemedText
          style={[
            compact ? styles.tileText : styles.cardText,
            state === 'selected' && { color: theme.onTint },
          ]}>
          {label}
        </ThemedText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
  },
  tile: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
    borderWidth: 2,
  },
  cardText: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: 500 },
  tileText: { fontSize: 18, lineHeight: 26, fontWeight: 500 },
  faded: { opacity: 0.35 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  lifted: { transform: [{ scale: 1.06 }] },
});
