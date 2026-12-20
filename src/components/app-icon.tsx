import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { ICON_COLORS, mixColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

export type AppIconName = keyof typeof ICON_COLORS;

/**
 * How a part is painted:
 *   body   the main shape, a soft gradient from light to the icon's colour
 *   inner  a detail in the deeper shade
 *   shade  a see-through deeper patch (the shaded half of a shape)
 *   light  a see-through white highlight
 *   line   a stroke in the deeper shade
 *   wline  a white stroke
 */
type Role = 'body' | 'inner' | 'shade' | 'light' | 'line' | 'wline';
/** A part: its role, an SVG path on a 48 × 48 grid and an optional transform. */
type Part = [Role, string, string?];

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ` +
  `H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;

/** A five-pointed star, shared by the star and its outline. */
const STAR =
  'M24 6.5 L28.8 18.9 L42.1 19.6 L31.8 28 L35.2 40.9 L24 33.7 L12.8 40.9 L16.2 28 L5.9 19.6 L19.2 18.9 Z';
/** A raised open hand (fingers, palm and thumb as one shape), tilted to wave. */
const HAND =
  'M14 13 A3 3 0 0 1 20 13 V32 H14 Z M20.5 9 A3 3 0 0 1 26.5 9 V32 H20.5 Z M27 11 A3 3 0 0 1 33 11 V32 H27 Z M33.5 15.8 A2.8 2.8 0 0 1 39 15.8 V32 H33.5 Z M14 24 H39 V34 Q39 43 30 43 H23 Q14 43 14 34 Z M13.4 26.6 A4.4 9.5 -45 1 1 7.2 32.8 A4.4 9.5 -45 1 1 13.4 26.6 Z';
const WAVE = 'rotate(-12 26 28)';

/**
 * The shapes, set "C" of docs/design/icon-shapes.html (simple geometry, each
 * shape with a lit and a shaded half), with the flashcards of set "A".
 */
const SHAPES: Record<AppIconName, Part[]> = {
  ruby: [
    ['body', 'M24 5 L41 20 L24 43 L7 20 Z'],
    ['shade', 'M24 5 L41 20 L24 43 Z'],
    ['light', 'M24 5 L7 20 H24 Z'],
  ],
  streak: [
    ['body', 'M24 4 C24 4 38 17 38 28 A14 14 0 0 1 10 28 C10 17 24 4 24 4 Z'],
    ['shade', 'M24 4 C24 4 38 17 38 28 A14 14 0 0 1 24 42 Z'],
    ['light', circle(24, 30, 5)],
  ],
  // The streak flame turned to ice: the same flame, icy, with frost lines and a sparkle.
  streakIce: [
    ['body', 'M24 4 C24 4 38 17 38 28 A14 14 0 0 1 10 28 C10 17 24 4 24 4 Z'],
    ['shade', 'M24 4 C24 4 38 17 38 28 A14 14 0 0 1 24 42 Z'],
    ['wline', 'M24 20 V36'],
    ['wline', 'M17 24 L31 32'],
    ['wline', 'M17 32 L31 24'],
    ['light', 'M16 14 L17.5 17.5 L21 19 L17.5 20.5 L16 24 L14.5 20.5 L11 19 L14.5 17.5 Z'],
  ],
  // A streak freeze: an ice crystal (hexagon) with a white snowflake on it.
  freeze: [
    ['body', 'M24 4 L41.3 14 V34 L24 44 L6.7 34 V14 Z'],
    ['shade', 'M24 4 L41.3 14 V34 L24 44 Z'],
    ['wline', 'M24 12 V36'],
    ['wline', 'M13.6 18 L34.4 30'],
    ['wline', 'M13.6 30 L34.4 18'],
    ['wline', 'M20.5 13.5 L24 16.5 L27.5 13.5'],
    ['wline', 'M20.5 34.5 L24 31.5 L27.5 34.5'],
  ],
  cards: [
    ['body', rrect(9, 9, 24, 30, 6), 'rotate(-14 21 24)'],
    ['shade', rrect(9, 9, 24, 30, 6), 'rotate(-14 21 24)'],
    ['body', rrect(15, 12, 25, 31, 6)],
    [
      'inner',
      'M27.5 20 L29.8 24.6 L34.8 25.3 L31.2 28.8 L32 33.8 L27.5 31.4 L23 33.8 L23.8 28.8 L20.2 25.3 L25.2 24.6 Z',
    ],
  ],
  lesson: [
    ['body', 'M5 11 Q14 8 23 13 V41 Q14 36 5 39 Z'],
    ['body', 'M43 11 Q34 8 25 13 V41 Q34 36 43 39 Z'],
    ['shade', 'M43 11 Q34 8 25 13 V41 Q34 36 43 39 Z'],
  ],
  daily: [
    ['body', 'M9 32 A15 15 0 0 1 39 32 Z'],
    ['light', 'M15 32 A9 9 0 0 1 33 32 Z'],
    ['line', 'M5 37 H43'],
    ['line', 'M13 43 H35'],
    ['line', 'M24 6 V11'],
    ['line', 'M9.5 13.5 L13 17'],
    ['line', 'M38.5 13.5 L35 17'],
  ],
  goal: [
    ['body', circle(24, 24, 19)],
    ['wline', 'M15 25 L21.5 31.5 L33.5 18'],
  ],
  challenge: [
    ['inner', 'M15 4 H22 L27 17 H20 Z'],
    ['shade', 'M33 4 H26 L21 17 H28 Z'],
    ['body', circle(24, 30, 13)],
    [
      'light',
      'M24 22.5 L26.2 27 L31 27.6 L27.5 31 L28.4 35.8 L24 33.5 L19.6 35.8 L20.5 31 L17 27.6 L21.8 27 Z',
    ],
  ],
  focus: [
    ['body', 'M12 6 H36 V10 Q36 18 28 24 Q36 30 36 38 V42 H12 V38 Q12 30 20 24 Q12 18 12 10 Z'],
    ['inner', 'M16.5 13 H31.5 Q30 18.5 24 21.5 Q18 18.5 16.5 13 Z'],
    ['inner', 'M17 39 Q18 33 24 30.5 Q30 33 31 39 Z'],
    ['line', 'M9 5 H39'],
    ['line', 'M9 43 H39'],
  ],
  stats: [
    ['body', rrect(5, 7, 38, 34, 9)],
    ['wline', 'M12 32 L20 23 L27 28 L36 16'],
    ['light', circle(36, 16, 2.6)],
  ],
  shop: [
    ['line', 'M17 19 V14 A7 7 0 0 1 31 14 V19'],
    ['body', 'M10 16 H38 L40 39 Q40.3 43 36.5 43 H11.5 Q7.7 43 8 39 Z'],
    ['shade', 'M30 16 H38 L40 39 Q40.3 43 36.5 43 H32 Z'],
  ],
  review: [
    ['body', circle(24, 24, 19)],
    ['shade', 'M24 5 A19 19 0 0 1 24 43 Z'],
    ['wline', 'M32.5 20 A9 9 0 0 0 16 19'],
    ['wline', 'M15.5 28 A9 9 0 0 0 32 29'],
    ['wline', 'M33 14.5 V20.5 H27'],
    ['wline', 'M15 33.5 V27.5 H21'],
  ],
  star: [
    ['body', STAR],
    ['shade', 'M24 6.5 L28.8 18.9 L42.1 19.6 L31.8 28 L35.2 40.9 L24 33.7 Z'],
  ],
  starOutline: [['line', STAR]],
  check: [
    ['body', circle(24, 24, 19)],
    ['shade', 'M24 5 A19 19 0 0 1 24 43 Z'],
    ['wline', 'M15 25 L21.5 31.5 L33.5 18'],
  ],
  pause: [
    ['body', circle(24, 24, 19)],
    ['wline', 'M19.5 17 V31'],
    ['wline', 'M28.5 17 V31'],
  ],
  wave: [
    ['body', HAND, WAVE],
    ['shade', rrect(19.6, 18, 1.3, 13, 0.6), WAVE],
    ['shade', rrect(26.1, 18, 1.3, 13, 0.6), WAVE],
    ['shade', rrect(32.6, 20, 1.3, 11, 0.6), WAVE],
    ['light', circle(22, 36, 2.6), WAVE],
    ['line', 'M40 4.5 Q44.5 7.5 45 12.5'],
    ['line', 'M37.5 9 Q40 10.5 40.5 13.5'],
  ],
};

/** Whether a string names one of the app's icons (and is not, say, an emoji). */
export function isAppIcon(value: string): value is AppIconName {
  return value in ICON_COLORS;
}

type Props = {
  name: AppIconName;
  /** Width and height in points. */
  size?: number;
};

/**
 * One of the app's icons, drawn with react-native-svg in the "soft
 * gradient" style: a gentle light-to-deeper gradient, details in the deeper
 * shade and a faint shadow below. Used in place of emoji for the app's own
 * things (rubies, streak, flashcards, lessons, the daily session, goals,
 * challenges, focus, statistics, the shop, reviews).
 */
export function AppIcon({ name, size = 24 }: Props) {
  const { scheme } = useAppearance();
  // Every icon needs its own gradient id: on the web all icons share one page.
  const id = `icon${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const color = ICON_COLORS[name];
  const detail = mixColors(color.vivid, color.deep, 0.3);
  const parts = SHAPES[name];
  const stroke = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mixColors(color.fill, '#ffffff', 0.15)} />
          <Stop offset="1" stopColor={mixColors(color.fill, color.vivid, 0.5)} />
        </LinearGradient>
      </Defs>
      {/* The shadow: the main shapes again, a little lower and see-through. */}
      <G transform="translate(0 2)" opacity={scheme === 'dark' ? 0.35 : 0.18}>
        {parts
          .filter(([role]) => role === 'body')
          .map(([, d, transform], i) => (
            <Path key={i} d={d} transform={transform} fill={color.deep} />
          ))}
      </G>
      {parts.map(([role, d, transform], i) => {
        const common = { d, transform };
        switch (role) {
          case 'body':
            return <Path key={i} {...common} fill={`url(#${id})`} />;
          case 'inner':
            return <Path key={i} {...common} fill={detail} />;
          case 'shade':
            return <Path key={i} {...common} fill={color.deep} fillOpacity={0.18} />;
          case 'light':
            return <Path key={i} {...common} fill="#ffffff" fillOpacity={0.55} />;
          case 'line':
            return <Path key={i} {...common} {...stroke} stroke={detail} strokeWidth={3} />;
          case 'wline':
            return <Path key={i} {...common} {...stroke} stroke="#ffffff" strokeWidth={3.4} />;
        }
      })}
    </Svg>
  );
}
