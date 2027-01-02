import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const STAR = 'M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z';
const FLAME =
  'M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.2 1.8 2.5C10 9 10.5 5.5 12 3z';

/** Each icon as one outline on a 24 × 24 grid; `filled` ones are painted in. */
export const ICON_PATHS = {
  // The tabs and the settings.
  home: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z',
  stats: 'M6 20v-6M12 20V4M18 20v-10',
  courses: 'M3 5h5a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H3zM21 5h-5a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h6z',
  focus: `${circle(12, 13.5, 7.5)}M12 9.5v4l2.5 2M9.5 3h5`,
  settings: `M4 7h10M18 7h2M4 17h2M10 17h10${circle(16, 7, 2)}${circle(8, 17, 2)}`,
  // What the learner does and earns.
  ruby: 'M7 4.5h10l4 5L12 20 3 9.5zM3 9.5h18M9 9.5l3 10.5 3-10.5',
  streak: FLAME,
  streakLit: FLAME,
  freeze: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
  cards: 'M6 7h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 3.5h8.5a2 2 0 0 1 2 2V17',
  lesson: 'M3 5h5a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H3zM21 5h-5a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h6z',
  daily: `${circle(12, 12, 4)}M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4`,
  goal: `${circle(12, 12, 8.5)}${circle(12, 12, 4)}`,
  challenge: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1 5 3.7 5.3M16 6h3.5c0 3-1 5-3.7 5.3M12 14v4M8.5 20h7',
  review: 'M19.5 9.5A8 8 0 0 0 5.2 8M4.5 14.5A8 8 0 0 0 18.8 16M5 4v4h4M19 20v-4h-4',
  star: STAR,
  starOutline: STAR,
  check: 'M5 12.5l4.5 4.5L19 7.5',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5.5v13l10.5-6.5z',
  flag: 'M6 21V4M6 5h11l-2.5 4L17 13H6',
  wordcheck: `${circle(12, 12, 8.5)}M8.5 12.5l2.5 2.5 4.5-5`,
  // Tools of a course.
  plus: 'M12 5v14M5 12h14',
  gym: 'M7 7v10M17 7v10M7 12h10M4 9.5v5M20 9.5v5',
  chat: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z',
  material: 'M7 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM14 3.5V8h4.5M9 12.5h6M9 16h6',
  homework: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM13.5 7.5l3 3',
  camera: `M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z${circle(12, 13.5, 3.5)}`,
  photo: `M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5zM4 17l5-5 4 4 2.5-2.5L20 18${circle(15.5, 8.8, 1.3)}`,
  // Controls.
  close: 'M6 6l12 12M18 6 6 18',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  mic: 'M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0V6A2.5 2.5 0 0 1 12 3.5zM6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  down: 'M6 9.5l6 6 6-6',
} as const;

export type AppIconName = keyof typeof ICON_PATHS;

const FILLED: readonly AppIconName[] = ['star', 'streakLit', 'play'];

type Props = {
  name: AppIconName;
  /** Width and height in points. */
  size?: number;
  /** The text colour unless given. */
  color?: string;
};

/**
 * One of the app's icons: a thin line drawing in the colour of the text
 * beside it, drawn with react-native-svg, so no icon library is needed.
 * (Celebrations use the coloured RewardIcon.)
 */
export function AppIcon({ name, size = 24, color }: Props) {
  const theme = useTheme();
  const ink = color ?? theme.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={ICON_PATHS[name]}
        stroke={ink}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={FILLED.includes(name) ? ink : 'none'}
      />
    </Svg>
  );
}
