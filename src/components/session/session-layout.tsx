import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { useHideTabBar } from '@/components/floating-tab-bar';
import { PressScale } from '@/components/press-scale';
import { easeOut } from '@/components/session/motion';
import { ThemedView } from '@/components/themed-view';
import { Duration } from '@/constants/motion';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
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
  /** The page starts at the top (questions); otherwise it stands in the middle while it is short. */
  fromTop?: boolean;
  children: ReactNode;
};

/**
 * The frame of every step-by-step session (guided lesson, practice): a bar
 * on top with close, progress and sound; the page in the middle; and the
 * action at the bottom edge, where the thumb is. The floating tab bar is
 * hidden meanwhile.
 */
export function SessionLayout({ progress, sound, onToggleSound, onClose, footer, fromTop, children }: Props) {
  const theme = useTheme();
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
      <SafeAreaView style={styles.fill}>
        <View style={styles.row}>
          <View style={styles.topBar}>
            <PressScale
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={Spacing.two}
              style={styles.round}>
              <AppIcon name="close" />
            </PressScale>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <Animated.View style={[styles.bar, { backgroundColor: theme.tint, width }]} />
            </View>
            {sound !== null && (
              <PressScale
                onPress={onToggleSound}
                accessibilityRole="switch"
                accessibilityState={{ checked: sound }}
                accessibilityLabel={t('common.sound')}
                hitSlop={Spacing.two}
                style={styles.round}>
                <AppIcon name={sound ? 'sound' : 'mute'} />
              </PressScale>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.scroll, fromTop && styles.top]}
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
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 2 },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.three },
  top: { justifyContent: 'flex-start' },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  footer: { width: '100%', maxWidth: MaxContentWidth, padding: Spacing.three, gap: Spacing.two },
});
