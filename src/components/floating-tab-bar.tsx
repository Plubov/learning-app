import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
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

const TABS: readonly { name: TabIconName; href: Href; path: string; label: TextKey }[] = [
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
    <TabBarVisibility.Provider value={visibility}>
      <TabBarSpace.Provider value={visible ? BAR_HEIGHT + GAP : 0}>
        <View style={styles.fill}>
          {children}
          {visible && <FloatingTabBar />}
        </View>
      </TabBarSpace.Provider>
    </TabBarVisibility.Provider>
  );
}

/** A floating pill with thin icons and no labels; the open tab gets a soft round highlight. */
function FloatingTabBar() {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const current = tabOf(pathname);

  function open(href: Href) {
    // From a screen opened above the tabs: close it (and any below it) first.
    if (!isTabPage(pathname) && router.canDismiss()) router.dismissAll();
    router.navigate(href);
  }

  return (
    // The outer row centres the bar; on a wide screen it keeps a phone-like width.
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + GAP }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          cardShadow,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        {TABS.map((tab) => {
          const focused = tab.name === current;
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={t(tab.label)}
              onPress={() => open(tab.href)}
              style={styles.item}>
              {({ pressed }) => (
                <View
                  style={[
                    styles.iconWrap,
                    focused && { backgroundColor: theme.tintSoft },
                    pressed && styles.pressed,
                  ]}>
                  <TabIcon name={tab.name} color={focused ? theme.tint : theme.textSecondary} />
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
  pressed: { opacity: 0.6 },
});
