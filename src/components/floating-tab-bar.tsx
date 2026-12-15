import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarSpace } from '@/components/tab-bar-space';
import { TabIcon, type TabIconName } from '@/components/tab-icon';
import { Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';

const BAR_HEIGHT = 60;
const ICON_WRAP = 42;
const MAX_BAR_WIDTH = 440;
/** Space between the bar and the bottom edge. */
const GAP = Spacing.three;

export const TABS: readonly { name: TabIconName; href: Href; path: string; label: TextKey }[] = [
  { name: 'stats', href: '/stats', path: '/stats', label: 'tabs.stats' },
  { name: 'home', href: '/', path: '/', label: 'tabs.home' },
  { name: 'courses', href: '/courses', path: '/courses', label: 'tabs.courses' },
  { name: 'focus', href: '/focus', path: '/focus', label: 'tabs.focus' },
];

/**
 * The tab a screen belongs to, from its address: a course or deck belongs
 * to Courses, a project to Focus, the flashcard review and the daily
 * session to Home. Settings
 * belong to none (no tab is highlighted there).
 */
export function tabOf(pathname: string): TabIconName | null {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/review') || pathname.startsWith('/daily') || pathname.startsWith('/challenges')) {
    return 'home';
  }
  if (pathname.startsWith('/stats')) return 'stats';
  if (pathname.startsWith('/courses') || pathname.startsWith('/decks')) return 'courses';
  if (pathname.startsWith('/focus') || pathname.startsWith('/projects') || pathname.startsWith('/timer')) {
    return 'focus';
  }
  return null;
}

/** True on the four tab pages themselves (not on screens opened from them). */
function isTabPage(pathname: string): boolean {
  return TABS.some((tab) => tab.path === pathname);
}

/**
 * Where the tab pages are while swiping: 0 = Stats ... 3 = Focus, with
 * fractions in between. Set by the tabs layout (TabPositionBridge), read by
 * the bar so its highlight follows the finger.
 */
type Position = Animated.AnimatedInterpolation<number> | null;
const TabPosition = createContext<{ position: Position; setPosition: (p: Position) => void }>({
  position: null,
  setPosition: () => {},
});

/** The pages' swipe position while the tabs are shown, else null. */
export function useTabPosition(): Position {
  return useContext(TabPosition).position;
}

/**
 * Put into the tab navigator's `tabBar` (which is otherwise hidden): hands
 * the pages' swipe position to the floating bar. Draws nothing.
 */
export function TabPositionBridge({ position }: { position: Animated.AnimatedInterpolation<number> }) {
  const { setPosition } = useContext(TabPosition);
  useEffect(() => {
    setPosition(position);
    return () => setPosition(null);
  }, [position, setPosition]);
  return null;
}

type Visibility = { hide: () => () => void };
const TabBarVisibility = createContext<Visibility>({ hide: () => () => {} });

/**
 * Hides the floating tab bar while the calling screen is shown: lessons,
 * reviews and the focus timer, where nothing should lead away.
 */
export function useHideTabBar(active = true) {
  const { hide } = useContext(TabBarVisibility);
  useEffect(() => (active ? hide() : undefined), [hide, active]);
}

/**
 * Wraps the signed-in part of the app: draws the floating tab bar over every
 * screen (not only the four tabs), and gives pages room for it at their end
 * (see Screen). Hidden while a session runs (useHideTabBar) and while the
 * phone's keyboard is open.
 */
export function FloatingTabBarHost({ children }: { children: ReactNode }) {
  const [hiders, setHiders] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const [position, setPosition] = useState<Position>(null);
  const [visibility] = useState<Visibility>(() => ({
    hide: () => {
      setHiders((n) => n + 1);
      return () => setHiders((n) => n - 1);
    },
  }));

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const visible = hiders === 0 && !keyboard;
  return (
    <TabPosition.Provider value={{ position, setPosition }}>
    <TabBarVisibility.Provider value={visibility}>
      <TabBarSpace.Provider value={visible ? BAR_HEIGHT + GAP : 0}>
        <View style={styles.fill}>
          {children}
          {visible && <FloatingTabBar />}
        </View>
      </TabBarSpace.Provider>
    </TabBarVisibility.Provider>
    </TabPosition.Provider>
  );
}

/** The floating bar of the app: follows the pages while swiping, else the address. */
function FloatingTabBar() {
  const pathname = usePathname();
  const current = tabOf(pathname);
  const { position: swipe } = useContext(TabPosition);

  // On a tab page, follow the pages; on a screen above them, stand still
  // at its tab (or hide when it belongs to none, like Settings).
  const index = TABS.findIndex((tab) => tab.name === current);
  const [still] = useState(() => new Animated.Value(Math.max(0, index)));
  // The same number as an interpolation, the type the pages' position has.
  const [stillPosition] = useState(() => still.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }));
  // Before drawing, so coming back from a screen never shows the old tab for a frame.
  useLayoutEffect(() => {
    if (index >= 0) still.setValue(index);
  }, [index, still]);
  const position = isTabPage(pathname) && swipe ? swipe : stillPosition;

  function open(href: Href) {
    // From a screen opened above the tabs: close it (and any below it) first.
    if (!isTabPage(pathname) && router.canDismiss()) router.dismissAll();
    router.navigate(href);
  }

  return <TabBarView position={position} current={current} onOpen={(tab) => open(tab.href)} />;
}

/**
 * The bar as drawn: a floating pill with thin icons and no labels. A soft
 * round highlight sits under the tab at `position` (0 = Stats ... 3 =
 * Focus, fractions while swiping) and each icon fades to the highlight
 * colour as its page comes in. Without a current tab (Settings) nothing
 * is highlighted. Exported for the design preview.
 */
export function TabBarView({
  position,
  current,
  onOpen,
}: {
  position: Animated.AnimatedInterpolation<number>;
  current: TabIconName | null;
  onOpen: (tab: (typeof TABS)[number]) => void;
}) {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const highlighted = current !== null;

  const slot = width / TABS.length;
  const translateX = position.interpolate({
    inputRange: [0, TABS.length - 1],
    outputRange: [(slot - ICON_WRAP) / 2, (slot - ICON_WRAP) / 2 + slot * (TABS.length - 1)],
    extrapolate: 'clamp',
  });

  return (
    // The outer row centres the bar; on a wide screen it keeps a phone-like width.
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + GAP }]}>
      <View
        accessibilityRole="tablist"
        // The inner width, without the 1-pixel border on each side.
        onLayout={(event) => setWidth(event.nativeEvent.layout.width - 2)}
        style={[
          styles.bar,
          cardShadow,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        {width > 0 && highlighted && (
          <Animated.View
            pointerEvents="none"
            style={[styles.highlight, { backgroundColor: theme.tintSoft, transform: [{ translateX }] }]}
          />
        )}
        {TABS.map((tab, i) => {
          // 1 while this tab's page is shown, fading to 0 one page away.
          const near = position.interpolate({
            inputRange: [i - 1, i, i + 1],
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          });
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab.name === current }}
              accessibilityLabel={t(tab.label)}
              onPress={() => onOpen(tab)}
              style={styles.item}>
              {({ pressed }) => (
                <View style={[styles.iconWrap, pressed && styles.pressed]}>
                  <TabIcon name={tab.name} color={theme.textSecondary} />
                  {highlighted && (
                    <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: near }]}>
                      <TabIcon name={tab.name} color={theme.tint} />
                    </Animated.View>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  place: { position: 'absolute', left: Spacing.five, right: Spacing.five, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: MAX_BAR_WIDTH,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  iconWrap: {
    width: ICON_WRAP,
    height: ICON_WRAP,
    borderRadius: ICON_WRAP / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlight: {
    position: 'absolute',
    left: 0,
    width: ICON_WRAP,
    height: ICON_WRAP,
    borderRadius: ICON_WRAP / 2,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.92 }] },
});
