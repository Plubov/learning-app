import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { weekdayLabel } from '@/lib/stats';
import { chartPoints, chartY, smoothPath } from '@/lib/trend';

type Props = {
  /** One value per day, oldest first. */
  values: readonly number[];
  /** The dates of the values ("YYYY-MM-DD"); the last is today. */
  days: readonly string[];
  /** A daily goal, drawn as a dashed line; the chart is scaled so it fits. */
  goal?: number;
  /** How a value is read out, e.g. "25 min"; shown above today's point. */
  format: (value: number) => string;
  height?: number;
};

const PAD = 10;
const LABEL_WIDTH = 32;

/**
 * A soft line chart of the last days: a curved line with a light fill
 * below, a dot per day (today's larger, with its value), weekday names
 * under it and an optional dashed goal line. Drawn in pixels after the
 * width is known, so the line keeps its thickness on any screen.
 */
export function TrendChart({ values, days, goal, format, height = 120 }: Props) {
  const theme = useTheme();
  const { language } = useT();
  const [width, setWidth] = useState(0);

  const points = width > 0 ? chartPoints(values, width, height, PAD, goal) : [];
  const line = smoothPath(points);
  const last = points[points.length - 1];
  const area = last ? `${line} L${last.x},${height - PAD} L${points[0].x},${height - PAD} Z` : '';
  const goalY = goal !== undefined && goal > 0 ? chartY(goal, values, height, PAD, goal) : null;

  return (
    <View
      accessible
      accessibilityLabel={days
        .map((day, i) => `${weekdayLabel(day, language)} ${format(values[i])}`)
        .join(', ')}>
      <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.tint} stopOpacity={0.28} />
                <Stop offset="1" stopColor={theme.tint} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {goalY !== null && (
              <Line
                x1={PAD}
                x2={width - PAD}
                y1={goalY}
                y2={goalY}
                stroke={theme.textSecondary}
                strokeOpacity={0.6}
                strokeWidth={1}
                strokeDasharray="4 5"
              />
            )}
            <Path d={area} fill="url(#trendFill)" />
            <Path d={line} stroke={theme.tint} strokeWidth={2.5} fill="none" strokeLinecap="round" />
            {points.map((point, i) => (
              <Circle
                key={days[i]}
                cx={point.x}
                cy={point.y}
                r={i === points.length - 1 ? 5 : 3}
                fill={i === points.length - 1 ? theme.tint : theme.backgroundElement}
                stroke={theme.tint}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
        {last && (
          // Today's value, above its dot (moved down when the dot is near the top).
          <ThemedText
            type="smallBold"
            style={[
              styles.value,
              { color: theme.tint, right: 0, top: last.y < 28 ? last.y + 8 : last.y - 26 },
            ]}>
            {format(values[values.length - 1])}
          </ThemedText>
        )}
      </View>
      {/* Each weekday name sits right under its dot. */}
      <View style={styles.labels}>
        {points.map((point, i) => (
          <ThemedText
            key={days[i]}
            type="small"
            themeColor={i === points.length - 1 ? 'text' : 'textSecondary'}
            style={[styles.label, { left: point.x - LABEL_WIDTH / 2 }]}>
            {weekdayLabel(days[i], language)}
          </ThemedText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  value: { position: 'absolute', paddingRight: Spacing.one },
  labels: { height: 20, marginTop: Spacing.one },
  label: { position: 'absolute', width: LABEL_WIDTH, textAlign: 'center' },
});
