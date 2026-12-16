import { router, usePathname } from 'expo-router';
import { TopTabs } from 'expo-router/js-top-tabs';
import { useMemo, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TABS, tabOf, TabPositionBridge, useTabPosition } from '@/components/floating-tab-bar';
import { GoalBar } from '@/components/goal-bar';
import { PressScale } from '@/components/press-scale';
import { SwipeLock } from '@/components/swipe-lock';
import { TabIcon } from '@/components/tab-icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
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
  const theme = useTheme();
  return (
    <PressScale
      small
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel={t('settings.title')}
      hitSlop={Spacing.two}>
      <TabIcon name="settings" color={theme.textSecondary} />
    </PressScale>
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
  const position = useTabPosition();
  return (
    <ThemedView style={{ paddingTop: insets.top }}>
      <View style={styles.headerRow}>
        <SettingsButton />
        {/* Read out as one heading: the current tab's title. */}
        <View style={styles.titles} accessible accessibilityRole="header" accessibilityLabel={tab ? t(TITLES[tab]) : ''}>
          {position ? (
            // All four titles on top of each other; each fades in as its page
            // comes in while swiping.
            TABS.map((item, i) => (
              <Animated.View
                key={item.name}
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  styles.titleBox,
                  {
                    opacity: position.interpolate({
                      inputRange: [i - 1, i, i + 1],
                      outputRange: [0, 1, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}>
                <ThemedText style={styles.title} numberOfLines={1}>
                  {t(TITLES[item.name])}
                </ThemedText>
              </Animated.View>
            ))
          ) : (
            <ThemedText style={styles.title} numberOfLines={1}>
              {tab ? t(TITLES[tab]) : ''}
            </ThemedText>
          )}
        </View>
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
  // True while a finger is on a part that scrolls sideways itself (the
  // course carousel): then only that part moves, not the tabs. Lifting the
  // finger anywhere ends it.
  const [held, setHeld] = useState(false);
  const lock = useMemo(() => ({ hold: () => setHeld(true) }), []);
  const release = () => setHeld(false);
  return (
    <SwipeLock.Provider value={lock}>
      <View style={styles.fill} onTouchEnd={release} onTouchCancel={release}>
        <TabHeader />
        {/* The bar itself is drawn by FloatingTabBarHost in (app)/_layout.tsx,
            so it also stays on the screens opened from a tab. */}
        <TopTabs
          // Their own bar stays hidden; its swipe position moves the floating bar.
          tabBar={({ position }) => <TabPositionBridge position={position} />}
          // All four tabs are drawn (and load their data) right after the app
          // opens, so a swipe never shows an empty or loading page. With
          // `lazy` on, Expo Router draws a tab only once it is visited, and
          // `lazyPreloadDistance` does not change that.
          screenOptions={{ lazy: false, swipeEnabled: !held }}>
          <TopTabs.Screen name="stats" />
          <TopTabs.Screen name="index" />
          <TopTabs.Screen name="courses" />
          <TopTabs.Screen name="focus" />
        </TopTabs>
      </View>
    </SwipeLock.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
  titles: { flex: 1, height: 26 },
  titleBox: { justifyContent: 'center' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: 700 },
});
