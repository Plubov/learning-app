import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { gainFly, scoreFlip } from '@/components/session/flair';
import { ThemedText } from '@/components/themed-text';
import { EASE_OUT } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CourseStep as Step } from '@/lib/courses';
import { useT } from '@/lib/i18n';

/** Waits until the result page has settled, then the bar fills. */
const START_MS = 600;
const FILL_MS = 1100;

/**
 * The course's progress bar (0 to 100 %) on a lesson's result page: it
 * shows where the course stood before this lesson and then moves to where
 * it stands now, with "+N %" flying up and the number turning over. A
 * lesson done before does not move it. With "reduce motion" it shows the
 * new value at once.
 */
export function CourseStepBar({ step }: { step: Step }) {
  const { t } = useT();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const moves = step.after > step.before;
  const [shown, setShown] = useState(reduced || !moves ? step.after : step.before);

  useEffect(() => {
    if (shown === step.after) return;
    const timer = setTimeout(() => setShown(step.after), START_MS);
    return () => clearTimeout(timer);
  }, [shown, step.after]);

  const arrived = shown === step.after;
  return (
    <View style={styles.box} accessible accessibilityLabel={t('course.progressLabel', { n: step.after })}>
      <View style={styles.row}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('course.progress')}
        </ThemedText>
        <View style={styles.numbers}>
          {moves && arrived && !reduced && (
            <Animated.View
              style={[
                {
                  opacity: 0,
                  animationName: gainFly,
                  animationDuration: 1400,
                  animationDelay: FILL_MS - 300,
                  animationTimingFunction: easeOut,
                },
              ]}>
              <ThemedText type="smallBold" numberOfLines={1} style={{ color: theme.tint }}>
                +{step.after - step.before} %
              </ThemedText>
            </Animated.View>
          )}
          <Animated.View
            key={arrived ? 'after' : 'before'}
            style={
              moves && arrived && !reduced
                ? {
                    animationName: scoreFlip,
                    animationDuration: 500,
                    animationDelay: FILL_MS - 200,
                    animationTimingFunction: easeOut,
                  }
                : undefined
            }>
            <ThemedText type="smallBold">{arrived ? step.after : step.before} %</ThemedText>
          </Animated.View>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor: theme.tint,
              width: `${shown}%`,
              transitionProperty: 'width',
              transitionDuration: FILL_MS,
              transitionTimingFunction: easeOut,
            },
          ]}
        />
      </View>
    </View>
  );
}

const easeOut = cubicBezier(...EASE_OUT);

const styles = StyleSheet.create({
  box: { gap: Spacing.one, alignSelf: 'stretch' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  numbers: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  // Out of the layout flow and without children, so animating its width
  // re-lays out nothing else.
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 6 },
});
