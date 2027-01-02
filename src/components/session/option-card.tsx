import { useEffect } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { usePop, useShake } from '@/components/session/motion';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'done';

type Props = {
  label: string;
  state: OptionState;
  onPress: () => void;
  disabled?: boolean;
  /** Smaller, for word tiles. */
  compact?: boolean;
  /** Tall with the text at the bottom, for short answers two by two. */
  tall?: boolean;
  /** Held up while being dragged: solid, a little larger, with a shadow. */
  lifted?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * A tappable answer: an option of a multiple-choice question, one side of a
 * pair, or a word tile. White with a thin line, a black edge when chosen;
 * green or red with a tick or cross once checked. It bounces when it turns out right and
 * shakes when it turns out wrong.
 */
export function OptionCard({ label, state, onPress, disabled, compact, tall, lifted, style }: Props) {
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

  const line = [{ borderColor: 'transparent', backgroundColor: theme.backgroundElement }, cardShadow];
  const colors = {
    idle: compact ? { borderColor: theme.tintSoft, backgroundColor: theme.tintSoft } : line,
    // "My choice" is black (a word tile is filled): it never looks like "right", which is green.
    selected: { borderColor: theme.tint, backgroundColor: compact ? theme.tint : theme.tintSoft },
    correct: { borderColor: theme.success, backgroundColor: theme.successSoft },
    wrong: { borderColor: theme.danger, backgroundColor: theme.dangerSoft },
    done: line,
  }[state];
  const ink = {
    idle: theme.text,
    selected: compact ? theme.onTint : theme.text,
    correct: theme.success,
    wrong: theme.danger,
    done: theme.text,
  }[state];
  const mark = state === 'correct' ? 'check' : state === 'wrong' ? 'close' : null;

  return (
    <Animated.View style={[{ transform: [{ scale }, { translateX: offset }] }, style]}>
      <PressScale
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ selected: state === 'selected', disabled }}
        style={[
          compact ? styles.tile : styles.card,
          tall && styles.tall,
          { borderRadius: compact ? radius.control : radius.card },
          colors,
          state === 'done' && styles.faded,
          lifted && [styles.lifted, { borderColor: theme.tint }],
        ]}>
        {tall && <View style={styles.markBox}>{mark && <AppIcon name={mark} color={ink} />}</View>}
        <ThemedText style={[compact ? styles.tileText : styles.cardText, { color: ink }]}>{label}</ThemedText>
        {!tall && !compact && mark && <AppIcon name={mark} color={ink} />}
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    justifyContent: 'space-between',
    minHeight: 60,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three + Spacing.half,
    borderRadius: Radius.card,
    borderWidth: 2,
  },
  tile: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
    borderWidth: 2,
  },
  tall: { flexDirection: 'column', alignItems: 'flex-start', gap: Spacing.one, minHeight: 104 },
  markBox: { height: 24, alignSelf: 'flex-end' },
  cardText: { flexShrink: 1, fontSize: 18, lineHeight: 26, fontWeight: 500 },
  tileText: { fontSize: 18, lineHeight: 26, fontWeight: 500 },
  faded: { opacity: 0.35 },
  lifted: { transform: [{ scale: 1.06 }] },
});
