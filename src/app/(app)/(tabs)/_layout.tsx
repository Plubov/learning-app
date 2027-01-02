import { TopTabs } from 'expo-router/js-top-tabs';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { TabPositionBridge, TABS, usePagesPosition } from '@/components/floating-tab-bar';
import { SwipeLock } from '@/components/swipe-lock';
import { elasticSides } from '@/lib/elastic';

/**
 * The app opens on Home, even though Stats is the first tab from the left.
 * (Read by Expo Router; the folder name "(tabs)" is not part of URLs, so "/"
 * is Home and "/stats" is Stats.)
 */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * The main areas of the app: Stats (statistics and daily goals), Home
 * (reviews and the next lesson), Courses & decks, and Focus (the study
 * timer). They sit side by side and can be switched by swiping left or
 * right, or with the bar at the bottom. (Top tabs from Expo Router, with
 * their own bar hidden; they swipe with react-native-tab-view, using the
 * phone's native pager.) Every other screen is pushed above the tabs by the
 * stack in (app)/_layout.tsx; the floating bar stays over it. Each tab
 * draws its own top (ScreenTop).
 */
export default function TabsLayout() {
  // True while a finger is on a part that scrolls sideways itself (the
  // course carousel): then only that part moves, not the tabs. Lifting the
  // finger anywhere ends it.
  const [held, setHeld] = useState(false);
  const lock = useMemo(() => ({ hold: () => setHeld(true) }), []);
  const release = () => setHeld(false);

  // On the web, the first and last tab stretch when pulled past the side.
  const area = useRef<ComponentRef<typeof View>>(null);
  const stretching = useRef<ComponentRef<typeof View>>(null);
  const pages = usePagesPosition();
  useEffect(() => {
    if (Platform.OS !== 'web' || !pages) return;
    // On the web these are HTML elements.
    const outer = area.current as unknown as HTMLElement | null;
    const inner = stretching.current as unknown as HTMLElement | null;
    if (!outer || !inner) return;
    return elasticSides(outer, inner, (back) =>
      back ? pages.get() < 0.1 : pages.get() > TABS.length - 1.1,
    );
  }, [pages]);

  return (
    <SwipeLock.Provider value={lock}>
      <View ref={area} style={styles.area} onTouchEnd={release} onTouchCancel={release}>
        {/* The bar itself is drawn by FloatingTabBarHost in (app)/_layout.tsx,
            so it also stays on the screens opened from a tab. */}
        <View ref={stretching} style={styles.fill}>
          <TopTabs
            // Their own bar stays hidden; its position moves the floating bar.
            tabBar={({ position, state }) => <TabPositionBridge position={position} index={state.index} />}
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
      </View>
    </SwipeLock.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, area: { flex: 1, overflow: 'hidden' } });
