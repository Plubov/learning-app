import { router, usePathname } from 'expo-router';
import { TopTabs } from 'expo-router/js-top-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabOf } from '@/components/floating-tab-bar';
import { GoalBar } from '@/components/goal-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useT, type TextKey } from '@/lib/i18n';

/** The title of each tab, shown in the shared header. */
const TITLES: Record<'stats' | 'home' | 'courses' | 'focus', TextKey> = {
  stats: 'tabs.stats',
  home: 'tabs.home',
  courses: 'tabs.library',
  focus: 'tabs.focus',
};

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
 * The header above the tabs: settings button and the current tab's title,
 * and below them today's goal. It stays in place while the tab's content
 * scrolls and while swiping between tabs.
 */
function TabHeader() {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const tab = tabOf(usePathname());
  const title = tab ? t(TITLES[tab]) : '';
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
 * The main areas of the app: Stats (statistics and daily goals), Home
 * (reviews and the next lesson), Courses & decks, and Focus (the study
 * timer). They sit side by side and can be switched by swiping left or
 * right, or with the bar at the bottom. (Top tabs from Expo Router, with
 * their own bar hidden; they swipe with react-native-tab-view, using the
 * phone's native pager.) Every other screen is pushed above the tabs by the
 * stack in (app)/_layout.tsx; the floating bar stays over it.
 */
export default function TabsLayout() {
  return (
    <View style={styles.fill}>
      <TabHeader />
      {/* The bar itself is drawn by FloatingTabBarHost in (app)/_layout.tsx,
          so it also stays on the screens opened from a tab. */}
      <TopTabs
        tabBar={() => null}
        // A tab is drawn the first time it is shown, its neighbours just
        // before, so a swipe never shows an empty page.
        screenOptions={{ lazy: true, lazyPreloadDistance: 1 }}>
        <TopTabs.Screen name="stats" />
        <TopTabs.Screen name="index" />
        <TopTabs.Screen name="courses" />
        <TopTabs.Screen name="focus" />
      </TopTabs>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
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
