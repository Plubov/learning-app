import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoalBar } from '@/components/goal-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useT } from '@/lib/i18n';

/**
 * The app opens on Home, even though Stats is the first tab from the left.
 * (Read by Expo Router; the folder name "(tabs)" is not part of URLs, so "/"
 * is Home and "/stats" is Stats.)
 */
export const unstable_settings = { initialRouteName: 'index' };

/** The gear at the top left of every tab: opens the settings (language, sound, voices, keyboard, account). */
function SettingsButton() {
  const { t } = useT();
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel={t('settings.title')}
      hitSlop={Spacing.two}
      style={({ pressed }) => pressed && styles.faded}>
      <Text style={styles.gear}>⚙️</Text>
    </Pressable>
  );
}

/**
 * The header of every tab: settings button and title, and below them
 * today's goal. Being part of the header, the goal bar stays in place while
 * the tab's content scrolls.
 */
function TabHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={{ paddingTop: insets.top }}>
      <View style={styles.headerRow}>
        <SettingsButton />
        <ThemedText style={styles.title} numberOfLines={1}>
          {title}
        </ThemedText>
      </View>
      <GoalBar />
    </ThemedView>
  );
}

/**
 * The main areas of the app, switched with the bar at the bottom: Stats
 * (statistics and daily goals), Home (reviews and the next lesson), Courses
 * & decks, and Focus (the study timer). Every other screen is pushed above
 * the tabs by the stack in (app)/_layout.tsx; the floating bar stays over it.
 */
export default function TabsLayout() {
  const { t } = useT();
  return (
    // The bar itself is drawn by FloatingTabBarHost in (app)/_layout.tsx, so it
    // also stays on the screens opened from a tab.
    <Tabs
      tabBar={() => null}
      screenOptions={{ header: ({ options }) => <TabHeader title={options.title ?? ''} /> }}>
      <Tabs.Screen name="stats" options={{ title: t('tabs.stats') }} />
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="courses" options={{ title: t('tabs.library') }} />
      <Tabs.Screen name="focus" options={{ title: t('tabs.focus') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  faded: { opacity: 0.45 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
  title: { flex: 1, fontSize: 18, lineHeight: 26, fontWeight: 700 },
  gear: { fontSize: 22, lineHeight: 28 },
});
