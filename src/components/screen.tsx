import { useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarSpace } from '@/components/tab-bar-space';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  children: ReactNode;
  /**
   * For screens without a header bar (the tabs): what stands at the very
   * top, from edge to edge (see ScreenTop). It scrolls with the page.
   */
  top?: ReactNode;
  /** The top is a block of colour: the strip behind the phone's clock gets it too. */
  filledTop?: boolean;
};

/**
 * Standard screen body: scrolls, keeps clear of the phone's bottom edge
 * (and of the floating tab bar on a tab), and limits the width on large
 * screens (tablet, desktop browser).
 */
export function Screen({ children, top, filledTop }: Props) {
  const theme = useTheme();
  const tabBar = useContext(TabBarSpace);
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={styles.fill}>
      {top !== undefined && (
        // Stays in place, so the page never runs under the clock.
        <View style={{ height: insets.top, backgroundColor: filledTop ? theme.hero : theme.background }} />
      )}
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.fill}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: tabBar }}
          keyboardShouldPersistTaps="handled">
          {top}
          <View style={styles.page}>
            <View style={styles.content}>{children}</View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: Spacing.three, alignItems: 'center' },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
});
