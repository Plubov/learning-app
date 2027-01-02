import { StyleSheet, View } from 'react-native';

import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A row of rounded chips of which one is chosen, e.g. "25 min · 45 min · 60 min". */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  label,
  onChange,
}: {
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((option) => {
        const chosen = option === value;
        return (
          <PressScale
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityState={{ selected: chosen }}
            style={[
              styles.chip,
              { backgroundColor: chosen ? theme.tint : theme.tintSoft },
            ]}>
            <ThemedText style={[styles.label, { color: chosen ? theme.onTint : theme.text }]}>
              {label(option)}
            </ThemedText>
          </PressScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  label: { fontSize: 15, lineHeight: 20, fontWeight: 500 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three + Spacing.one,
    borderRadius: 999,
  },
});
