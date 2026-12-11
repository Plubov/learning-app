import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoalBar } from '@/components/goal-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TabBarSpace } from '@/components/tab-bar-space';
import { TabIcon, type TabIconName } from '@/components/tab-icon';
import { Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/**
 * The app opens on Home, even though Stats is the first tab from the left.
 * (Read by Expo Router; the folder name "(tabs)" is not part of URLs, so "/"
 * is Home and "/stats" is Stats.)
 */
export const unstable_settings = { initialRouteName: 'index' };

/** A tab's icon; the open tab gets a soft round highlight behind it. */
function TabButtonIcon({ name, focused }: { name: TabIconName; focused: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconWrap, focused && { backgroundColor: theme.tintSoft }]}>
      <TabIcon name={name} color={focused ? theme.tint : theme.textSecondary} />
    </View>
  );
}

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
 * the tabs by the stack in (app)/_layout.tsx and covers the tab bar.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const gap = Spacing.three;
  return (
    // The bar floats over the page; pages leave room for it at their end
    // (the phone's own bottom edge is already kept clear by each page).
    <TabBarSpace.Provider value={BAR_HEIGHT + gap}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.tint,
          tabBarInactiveTintColor: theme.textSecondary,
          // A floating pill with thin icons and no labels: the page shows
          // around it. The tab names are still read by screen readers.
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: theme.backgroundElement,
            borderTopWidth: 1,
            borderWidth: 1,
            borderTopColor: theme.border,
            borderColor: theme.border,
            borderRadius: BAR_HEIGHT / 2,
            height: BAR_HEIGHT,
            position: 'absolute',
            left: 0,
            right: 0,
            marginHorizontal: Spacing.five,
            marginBottom: insets.bottom + gap,
            paddingTop: 0,
            paddingBottom: 0,
            // The same soft shadow as the cards.
            ...cardShadow,
          },
          tabBarItemStyle: { justifyContent: 'center', alignItems: 'center', paddingVertical: 0 },
          tabBarIconStyle: { width: ICON_WRAP, height: ICON_WRAP },
          header: ({ options }) => <TabHeader title={options.title ?? ''} />,
        }}>
        <Tabs.Screen
          name="stats"
          options={{
            title: t('tabs.stats'),
            tabBarIcon: ({ focused }) => <TabButtonIcon name="stats" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ focused }) => <TabButtonIcon name="home" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="courses"
          options={{
            // The full name in the header; the short one for screen readers.
            title: t('tabs.library'),
            tabBarAccessibilityLabel: t('tabs.courses'),
            tabBarIcon: ({ focused }) => <TabButtonIcon name="courses" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="focus"
          options={{
            title: t('tabs.focus'),
            tabBarIcon: ({ focused }) => <TabButtonIcon name="focus" focused={focused} />,
          }}
        />
      </Tabs>
    </TabBarSpace.Provider>
  );
}

const BAR_HEIGHT = 60;
const ICON_WRAP = 42;

const styles = StyleSheet.create({
  iconWrap: {
    width: ICON_WRAP,
    height: ICON_WRAP,
    borderRadius: ICON_WRAP / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
