import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { easeOut, useNativeDriver } from '@/components/session/motion';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Duration } from '@/constants/motion';
import { ICON_COLORS, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { AREA_ICONS, areaLabelKey } from '@/lib/areas';
import type { AreaValue } from '@/lib/areas-data';
import { useT } from '@/lib/i18n';
import { polygonPath, radarFractions, radarPoint, ringPath } from '@/lib/radar';
import { formatDuration, shortDuration } from '@/lib/stats';

type Props = {
  /** The learner's areas, one axis each, first one at the top. */
  values: readonly AreaValue[];
};

const LABEL_WIDTH = 100;
/** Room above the top axis for its two-line label. */
const TOP_ROOM = 52;
const RINGS = [0.25, 0.5, 0.75, 1];

/**
 * The spider chart of the statistics page: one axis per area, the filled
 * shape is the time of the last 30 days (the busiest area reaches the
 * edge), and each label has the time and "★ n" milestones. The shape grows
 * out of the centre when it appears.
 */
export function AreaRadar({ values }: Props) {
  const theme = useTheme();
  const { radius: radii } = useTokens();
  const { t } = useT();
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (width === 0) return;
    // From 90 %, not from nothing; with "reduce motion" on it only fades in.
    const animation = Animated.timing(grow, {
      toValue: 1,
      duration: Duration.enter + 120,
      easing: easeOut,
      useNativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [grow, width]);

  const count = values.length;
  const cx = width / 2;
  // Room for the labels left and right of the side axes; at most 110 on wide screens.
  const radius = Math.max(50, Math.min(width / 2 - LABEL_WIDTH + 8, 110));
  // Tall enough for the top label and the labels below the lower axes; the
  // shape is centred in it, so it grows from the chart's centre.
  const cy = radius + 12 + TOP_ROOM;
  const height = width > 0 ? 2 * cy : 280;
  const fractions = radarFractions(values.map((v) => v.ms));
  const points = fractions.map((f, i) => radarPoint(i, count, f, radius, cx, cy));
  const empty = values.every((v) => v.ms === 0 && v.milestones === 0);

  return (
    <ThemedView type="backgroundElement" style={[styles.box, { borderRadius: radii.card }]}>
      <View
        style={{ height: height }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={values
          .map((v) => `${t(areaLabelKey(v.area))}: ${formatDuration(v.ms)}, ${v.milestones} ★`)
          .join('; ')}>
        {width > 0 && (
          <>
            <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
              {RINGS.map((f) => (
                <Path
                  key={f}
                  d={ringPath(count, f, radius, cx, cy)}
                  fill="none"
                  stroke={theme.border}
                  strokeWidth={1}
                />
              ))}
              {values.map((v, i) => {
                const end = radarPoint(i, count, 1, radius, cx, cy);
                return <Line key={v.area} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke={theme.border} strokeWidth={1} />;
              })}
            </Svg>
            {/* The shape on its own layer, so it can grow from the centre. */}
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: grow,
                  transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 1 : 0.9, 1] }) }],
                },
              ]}>
              <Svg width={width} height={height}>
                <Path
                  d={polygonPath(points)}
                  fill={theme.tint}
                  fillOpacity={0.22}
                  stroke={theme.tint}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                />
                {points.map((p, i) =>
                  fractions[i] > 0 ? (
                    <Circle key={values[i].area} cx={p.x} cy={p.y} r={4} fill={theme.tint} />
                  ) : null,
                )}
              </Svg>
            </Animated.View>
            {values.map((v, i) => {
              const anchor = radarPoint(i, count, 1, radius + 12, cx, cy);
              const dx = anchor.x - cx;
              const dy = anchor.y - cy;
              const side = Math.abs(dx) < 1 ? 'center' : dx > 0 ? 'right' : 'left';
              const wanted = side === 'center' ? anchor.x - LABEL_WIDTH / 2 : side === 'right' ? anchor.x : anchor.x - LABEL_WIDTH;
              // Kept inside the box.
              const left = Math.min(Math.max(0, wanted), width - LABEL_WIDTH);
              // Labels above the centre grow upwards from their axis end, so a
              // name on two lines does not run into the shape.
              const place =
                dy < -radius * 0.9
                  ? { bottom: height - anchor.y + 2 }
                  : dy < 0
                    ? { bottom: height - anchor.y - 20 }
                    : { top: anchor.y };
              const align = side === 'center' ? 'center' : side === 'right' ? 'left' : 'right';
              return (
                <View key={v.area} style={[styles.label, place, { left, width: LABEL_WIDTH }]}>
                  <ThemedText type="smallBold" numberOfLines={2} style={{ textAlign: align }}>
                    {AREA_ICONS[v.area]} {t(areaLabelKey(v.area))}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={{ textAlign: align }}>
                    {v.ms > 0 ? shortDuration(v.ms) : '–'}
                    {'  '}
                    <ThemedText type="small" style={{ color: ICON_COLORS.star.vivid }}>
                      ★
                    </ThemedText>{' '}
                    {v.milestones}
                  </ThemedText>
                </View>
              );
            })}
          </>
        )}
      </View>
      {empty && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
          {t('area.chartEmpty')}
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  box: { padding: Spacing.two, gap: Spacing.two },
  label: { position: 'absolute' },
  hint: { textAlign: 'center', paddingHorizontal: Spacing.two },
});
