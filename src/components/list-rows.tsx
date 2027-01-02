import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A plain list: its children below each other with a thin line between them. */
export function ListRows({ children }: { children: ReactNode }) {
  const theme = useTheme();
  // toArray leaves out null and false, so a hidden row draws no line.
  return Children.toArray(children).map((child, i) => (
    <View key={i} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}>
      {child}
    </View>
  ));
}

const styles = StyleSheet.create({
  // The gap of the page around it is taken back, so the lines sit evenly.
  row: { paddingVertical: Spacing.three, marginTop: -Spacing.three, marginBottom: 0 },
});
