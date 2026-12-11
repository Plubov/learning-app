import Svg, { Circle, Path } from 'react-native-svg';

export type TabIconName = 'stats' | 'home' | 'courses' | 'focus';

/**
 * Thin outline icons for the tab bar, drawn with react-native-svg (already
 * used for the page background), so no icon library is needed. Drawn on a
 * 24 × 24 grid with rounded line ends, in the given colour.
 */
export function TabIcon({ name, color, size = 24 }: { name: TabIconName; color: string; size?: number }) {
  const line = {
    stroke: color,
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'stats' && <Path d="M6 20v-6M12 20V4M18 20v-10" {...line} />}
      {name === 'home' && <Path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z" {...line} />}
      {name === 'courses' && (
        <Path
          d="M3 5h5a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H3zM21 5h-5a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h6z"
          {...line}
        />
      )}
      {name === 'focus' && (
        <>
          <Circle cx={12} cy={13.5} r={7.5} {...line} />
          <Path d="M12 9.5v4l2.5 2M9.5 3h5" {...line} />
        </>
      )}
    </Svg>
  );
}
