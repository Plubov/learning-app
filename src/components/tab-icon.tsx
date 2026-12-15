import Svg, { Circle, Path } from 'react-native-svg';

export type TabIconName = 'stats' | 'home' | 'courses' | 'focus';
/** The tab icons plus the settings gear in the header above the tabs. */
export type LineIconName = TabIconName | 'settings';

/**
 * Thin outline icons for the tab bar, drawn with react-native-svg (already
 * used for the page background), so no icon library is needed. Drawn on a
 * 24 × 24 grid with rounded line ends, in the given colour.
 */
export function TabIcon({ name, color, size = 24 }: { name: LineIconName; color: string; size?: number }) {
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
      {name === 'settings' && (
        <>
          <Circle cx={12} cy={12} r={3} {...line} />
          <Path
            d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
            {...line}
          />
        </>
      )}
    </Svg>
  );
}
