import { useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBackground } from '@/components/app-background';
import { TabBarSpace } from '@/components/tab-bar-space';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/**
 * Standard screen body: scrolls, keeps clear of the phone's bottom edge
 * (and of the floating tab bar on a tab), and limits the width on large
 * screens (tablet, desktop browser).
 */
export function Screen({ children }: { children: ReactNode }) {
  const tabBar = useContext(TabBarSpace);
  return (
    <ThemedView style={styles.fill}>
      <AppBackground />
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.fill}>
        <ScrollView
          contentContainerStyle={[styles.scroll, tabBar > 0 && { paddingBottom: Spacing.three + tabBar }]}
          keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { padding: Spacing.three, alignItems: 'center' },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
});
