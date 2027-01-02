import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated as PagerAnimated, Keyboard, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { TabBarSpace } from '@/components/tab-bar-space';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';

const BAR_HEIGHT = 60;
const BAR_PADDING = 6;
const ICON = 22;
/** A tab that is not open: only its icon. */
const CLOSED_WIDTH = 52;
/** Left and right of the icon and name in the open tab. */
const OPEN_PADDING = 18;
/** Where the name starts in the open tab. */
const LABEL_LEFT = OPEN_PADDING + ICON + Spacing.two;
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

/**
 * Where the tab pages are: 0 = Stats ... 3 = Focus, with fractions while
 * swiping. Written by TabPositionBridge, read by the bar, so the highlight
 * moves with the finger and does not wait for the address to change.
 */
const PagesPosition = createContext<SharedValue<number> | null>(null);

/** The pages' position, for parts that need to know which page is in view. */
export function usePagesPosition() {
  return useContext(PagesPosition);
}

/**
 * Put into the tab navigator's `tabBar` (which is otherwise hidden): hands
 * the pages' position to the floating bar. Shows nothing.
 */
export function TabPositionBridge(props: PagerPosition) {
  const pages = useContext(PagesPosition);
  return pages && <FollowPager {...props} target={pages} />;
}

type PagerPosition = { position: PagerAnimated.AnimatedInterpolation<number>; index: number };

/** Copies the pager's position into `target` on every frame it moves. */
export function FollowPager({ position, index, target }: PagerPosition & { target: SharedValue<number> }) {
  // The start, before anything has moved.
  const [first] = useState(index);
  useLayoutEffect(() => target.set(first), [first, target]);
  useEffect(() => {
    const id = position.addListener(({ value }) => {
      if (Number.isFinite(value)) target.set(value);
    });
    return () => position.removeListener(id);
  }, [position, target]);
  // The position only reports changes while something drawn uses it.
  return <PagerAnimated.View pointerEvents="none" style={[styles.probe, { opacity: position }]} />;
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
  const pages = useSharedValue(1);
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
    <PagesPosition.Provider value={pages}>
      <TabBarVisibility.Provider value={visibility}>
        <TabBarSpace.Provider value={visible ? BAR_HEIGHT + GAP : 0}>
          <View style={styles.fill}>
            {children}
            {visible && <FloatingTabBar pages={pages} />}
          </View>
        </TabBarSpace.Provider>
      </TabBarVisibility.Provider>
    </PagesPosition.Provider>
  );
}

/** The floating bar of the app: follows the pages on the tabs, else the address. */
function FloatingTabBar({ pages }: { pages: SharedValue<number> }) {
  const pathname = usePathname();
  const current = tabOf(pathname);
  const index = TABS.findIndex((tab) => tab.name === current);
  // On a screen opened above the tabs the bar stands still at its tab.
  const still = useSharedValue(Math.max(0, index));
  useLayoutEffect(() => {
    if (index >= 0) still.set(index);
  }, [index, still]);

  function open(href: Href) {
    // From a screen opened above the tabs: close it (and any below it) first.
    if (!isTabPage(pathname) && router.canDismiss()) router.dismissAll();
    router.navigate(href);
  }

  return (
    <TabBarView
      position={isTabPage(pathname) ? pages : still}
      current={current}
      onOpen={(tab) => open(tab.href)}
    />
  );
}

/**
 * The bar as drawn: a pill with thin icons. The open tab lies on a smaller
 * pill in the design's colour and shows its name; that pill slides and the
 * names fold in and out with `position` (0 = Stats ... 3 = Focus). Without
 * a current tab (Settings) nothing is highlighted. Exported for the design
 * preview.
 */
export function TabBarView({
  position,
  current,
  onOpen,
}: {
  position: SharedValue<number>;
  current: TabName | null;
  onOpen: (tab: (typeof TABS)[number]) => void;
}) {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  // How wide each name is; the bar shows once all are measured.
  const [labels, setLabels] = useState<readonly number[]>(() => TABS.map(() => 0));
  const measured = labels.every((width) => width > 0);
  const highlighted = current !== null;

  const highlight = useAnimatedStyle(() => {
    const tabs = labels.map((_, i) => i);
    const open = labels.map((width) => LABEL_LEFT + width + OPEN_PADDING);
    return {
      width: interpolate(position.get(), tabs, open, Extrapolation.CLAMP),
      transform: [
        {
          translateX: interpolate(
            position.get(),
            [0, labels.length - 1],
            [0, (labels.length - 1) * (CLOSED_WIDTH + Spacing.one)],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    // The outer row centres the bar.
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + GAP }]}>
      <View
        accessibilityRole="tablist"
        style={[styles.bar, cardShadow, { backgroundColor: theme.bar, opacity: measured ? 1 : 0 }]}>
        {highlighted && (
          <Animated.View
            pointerEvents="none"
            style={[styles.highlight, { backgroundColor: theme.barActive }, highlight]}
          />
        )}
        {TABS.map((tab, i) => (
          <PressScale
            key={tab.name}
            small
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.name === current }}
            accessibilityLabel={t(tab.label)}
            onPress={() => onOpen(tab)}>
            <TabItem
              tab={tab}
              index={i}
              position={position}
              highlighted={highlighted}
              labelWidth={labels[i]}
              onLabelWidth={(width) => setLabels((all) => all.map((old, k) => (k === i ? width : old)))}
            />
          </PressScale>
        ))}
      </View>
    </View>
  );
}

/** One tab: its icon, and its name as far as its page is in view. */
function TabItem({
  tab,
  index,
  position,
  highlighted,
  labelWidth,
  onLabelWidth,
}: {
  tab: (typeof TABS)[number];
  index: number;
  position: SharedValue<number>;
  highlighted: boolean;
  labelWidth: number;
  onLabelWidth: (width: number) => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  // 1 while this tab's page is shown, falling to 0 one page away.
  const box = useAnimatedStyle(() => {
    const near = highlighted ? Math.max(0, 1 - Math.abs(position.get() - index)) : 0;
    return { width: CLOSED_WIDTH + near * (LABEL_LEFT + labelWidth + OPEN_PADDING - CLOSED_WIDTH) };
  });
  const icon = useAnimatedStyle(() => {
    const near = highlighted ? Math.max(0, 1 - Math.abs(position.get() - index)) : 0;
    const closed = (CLOSED_WIDTH - ICON) / 2;
    return { transform: [{ translateX: closed + near * (OPEN_PADDING - closed) }] };
  });
  const shown = useAnimatedStyle(() => ({
    opacity: highlighted ? Math.max(0, 1 - Math.abs(position.get() - index)) : 0,
  }));
  return (
    <Animated.View style={[styles.item, box]}>
      <Animated.View style={[styles.icon, icon]}>
        <AppIcon name={tab.name} color={theme.onBar} size={ICON} />
        {/* The same icon in the colour for the highlight, fading in over it. */}
        <Animated.View style={[StyleSheet.absoluteFill, shown]}>
          <AppIcon name={tab.name} color={theme.onBarActive} size={ICON} />
        </Animated.View>
      </Animated.View>
      <Animated.View
        onLayout={(event) => onLabelWidth(Math.ceil(event.nativeEvent.layout.width))}
        style={[styles.labelBox, shown]}>
        <ThemedText numberOfLines={1} style={[styles.label, { color: theme.onBarActive }]}>
          {t(tab.label)}
        </ThemedText>
      </Animated.View>
    </Animated.View>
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
    padding: BAR_PADDING,
  },
  item: { height: BAR_HEIGHT - 2 * BAR_PADDING, justifyContent: 'center', overflow: 'hidden' },
  icon: { width: ICON, height: ICON },
  // Out of the flow with plenty of room, so a closing tab does not squeeze its name.
  labelBox: { position: 'absolute', left: LABEL_LEFT },
  highlight: {
    position: 'absolute',
    left: BAR_PADDING,
    top: BAR_PADDING,
    height: BAR_HEIGHT - 2 * BAR_PADDING,
    borderRadius: BAR_HEIGHT / 2,
  },
  probe: { position: 'absolute', width: 0, height: 0 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: 600 },
});
