import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { TabBarSpace } from '@/components/tab-bar-space';
import { ThemedText } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';

const BAR_HEIGHT = 60;
/** Space between the bar and the bottom edge. */
const GAP = Spacing.three;

export type TabName = 'stats' | 'home' | 'courses' | 'focus';

export const TABS: readonly { name: TabName; href: Href; path: string; label: TextKey }[] = [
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
export function tabOf(pathname: string): TabName | null {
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

/** The floating bar of the app. */
function FloatingTabBar() {
  const pathname = usePathname();

  function open(href: Href) {
    // From a screen opened above the tabs: close it (and any below it) first.
    if (!isTabPage(pathname) && router.canDismiss()) router.dismissAll();
    router.navigate(href);
  }

  return <TabBarView current={tabOf(pathname)} onOpen={(tab) => open(tab.href)} />;
}

/**
 * The bar as drawn: a black pill with thin icons. The open tab is a pill
 * in the design's colour with its name; without one (Settings) nothing is highlighted.
 * Exported for the design preview.
 */
export function TabBarView({
  current,
  onOpen,
}: {
  current: TabName | null;
  onOpen: (tab: (typeof TABS)[number]) => void;
}) {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    // The outer row centres the bar.
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + GAP }]}>
      <View accessibilityRole="tablist" style={[styles.bar, cardShadow, { backgroundColor: theme.bar }]}>
        {TABS.map((tab) => {
          const open = tab.name === current;
          const ink = open ? theme.onBarActive : theme.onBar;
          return (
            <PressScale
              key={tab.name}
              small
              accessibilityRole="tab"
              accessibilityState={{ selected: open }}
              accessibilityLabel={t(tab.label)}
              onPress={() => onOpen(tab)}
              style={[styles.item, open && [styles.open, { backgroundColor: theme.barActive }]]}>
              <AppIcon name={tab.name} color={ink} size={22} />
              {open && (
                <Animated.View entering={FadeIn.duration(Duration.small)}>
                  <ThemedText numberOfLines={1} style={[styles.label, { color: ink }]}>
                    {t(tab.label)}
                  </ThemedText>
                </Animated.View>
              )}
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  place: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    padding: 6,
  },
  item: {
    height: BAR_HEIGHT - 12,
    minWidth: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: BAR_HEIGHT / 2,
  },
  open: { paddingHorizontal: 18 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: 600 },
});
