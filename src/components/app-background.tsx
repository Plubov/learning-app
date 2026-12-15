import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

/**
 * The page background: a light base with a few large, soft patches of its
 * accent colour (sage, or the pastel chosen in Settings) that fade out. It fills its parent, sits behind the
 * content and ignores touches. Drawn with SVG (react-native-svg), because
 * plain views cannot fade out softly on phones.
 */
export function AppBackground() {
  const theme = useTheme();
  // Patches as fractions of the screen: centre x, centre y, radius x, radius y, colour, strength.
  const patches = [
    // Faint, so the page stays calm and the cards stand out.
    { cx: 0.05, cy: 0.04, rx: 0.75, ry: 0.32, color: theme.backgroundAccent, opacity: 0.15 },
    { cx: 1.0, cy: 0.42, rx: 0.65, ry: 0.3, color: theme.backgroundAccent, opacity: 0.1 },
    { cx: 0.0, cy: 0.88, rx: 0.8, ry: 0.32, color: theme.backgroundAccent, opacity: 0.11 },
  ];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {patches.map((p, i) => (
            <RadialGradient key={i} id={`patch${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={p.color} stopOpacity={p.opacity} />
              <Stop offset="1" stopColor={p.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {patches.map((p, i) => (
          <Ellipse
            key={i}
            cx={p.cx * 100}
            cy={p.cy * 100}
            rx={p.rx * 100}
            ry={p.ry * 100}
            fill={`url(#patch${i})`}
          />
        ))}
      </Svg>
    </View>
  );
}
