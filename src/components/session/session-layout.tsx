import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBackground } from '@/components/app-background';
import { useHideTabBar } from '@/components/floating-tab-bar';
import { PressScale } from '@/components/press-scale';
import { easeOut } from '@/components/session/motion';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Duration } from '@/constants/motion';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

type Props = {
  /** How far the session is, 0..1. */
  progress: number;
  /** Sound setting; null while it is loading (the switch is hidden then). */
  sound: boolean | null;
  onToggleSound: () => void;
  /** Leaves the session early. */
  onClose: () => void;
  /** Stays at the bottom of the screen: the button or the feedback for the page. */
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * The frame of every step-by-step session (guided lesson, practice): a bar
 * on top with close, progress and sound; the page in the middle; and the
 * action at the bottom edge, where the thumb is. The floating tab bar is
 * hidden meanwhile.
 */
export function SessionLayout({ progress, sound, onToggleSound, onClose, footer, children }: Props) {
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { t } = useT();
  useHideTabBar();
  // The bar glides to its new length instead of jumping.
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, {
      toValue: Math.min(1, Math.max(0, progress)),
      duration: Duration.progress,
      easing: easeOut,
      // Width cannot be animated natively; the fill is a small element
      // without children, so this stays cheap.
      useNativeDriver: false,
    }).start();
  }, [shown, progress]);
  const width = shown.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <ThemedView style={styles.fill}>
      <AppBackground />
      <SafeAreaView style={styles.fill}>
        <View style={styles.row}>
          <View style={styles.topBar}>
            <PressScale
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={Spacing.two}
              style={[styles.round, cardShadow, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={styles.icon} themeColor="textSecondary">
                ✕
              </ThemedText>
            </PressScale>
            <View style={[styles.track, { backgroundColor: theme.tintSoft }]}>
              <Animated.View style={[styles.bar, { backgroundColor: theme.tint, width }]} />
            </View>
            {sound !== null && (
              <PressScale
                onPress={onToggleSound}
                accessibilityRole="switch"
                accessibilityState={{ checked: sound }}
                accessibilityLabel={t('common.sound')}
                hitSlop={Spacing.two}
                style={[styles.round, cardShadow, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText style={styles.soundIcon}>{sound ? '🔊' : '🔇'}</ThemedText>
              </PressScale>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>

        {footer && (
          <View style={styles.row}>
            <View style={styles.footer}>{footer}</View>
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { alignItems: 'center' },
  topBar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 18, lineHeight: 24 },
  soundIcon: { fontSize: 18, lineHeight: 24 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 5 },
  // The page is centred in the space between the bars when it is short.
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.three },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  footer: { width: '100%', maxWidth: MaxContentWidth, padding: Spacing.three, gap: Spacing.two },
});
