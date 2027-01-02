import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ICON_COLORS, mixColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

/** Rewards that have a picture of their own. */
type RewardName = 'ruby' | 'streak' | 'challenge' | 'star';

/**
 * How a part is painted:
 *   body   the main shape, a soft gradient from light to the icon's colour
 *   inner  a detail in the deeper shade
 *   shade  a see-through deeper patch (the shaded half of a shape)
 *   light  a see-through white highlight
 */
type Role = 'body' | 'inner' | 'shade' | 'light';
/** A part: its role, an SVG path on a 48 × 48 grid and an optional transform. */
type Part = [Role, string, string?];

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;

/** A five-pointed star, shared by the star and its outline. */
const STAR =
  'M24 6.5 L28.8 18.9 L42.1 19.6 L31.8 28 L35.2 40.9 L24 33.7 L12.8 40.9 L16.2 28 L5.9 19.6 L19.2 18.9 Z';
/**
 * The shapes, set "C" of docs/design/icon-shapes.html (simple geometry, each
 * shape with a lit and a shaded half).
 */
const SHAPES: Record<RewardName, Part[]> = {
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
  challenge: [
    ['inner', 'M15 4 H22 L27 17 H20 Z'],
    ['shade', 'M33 4 H26 L21 17 H28 Z'],
    ['body', circle(24, 30, 13)],
    [
      'light',
      'M24 22.5 L26.2 27 L31 27.6 L27.5 31 L28.4 35.8 L24 33.5 L19.6 35.8 L20.5 31 L17 27.6 L21.8 27 Z',
    ],
  ],
  star: [
    ['body', STAR],
    ['shade', 'M24 6.5 L28.8 18.9 L42.1 19.6 L31.8 28 L35.2 40.9 L24 33.7 Z'],
  ],
};

function isReward(name: AppIconName): name is RewardName {
  return name in SHAPES;
}

type Props = {
  name: AppIconName;
  /** Width and height in points. */
  size?: number;
};

/**
 * A reward (ruby, flame, medal, star) in colour: a gentle light-to-deeper
 * gradient, details in the deeper shade and a faint shadow below. Only for
 * celebrations and ruby animations; anywhere else use AppIcon, the line
 * icons. A name without a picture of its own is drawn as its line icon.
 */
export function RewardIcon(props: Props) {
  return isReward(props.name) ? <Picture name={props.name} size={props.size} /> : <AppIcon {...props} />;
}

function Picture({ name, size = 24 }: { name: RewardName; size?: number }) {
  const { scheme } = useAppearance();
  // Every icon needs its own gradient id: on the web all icons share one page.
  const id = `icon${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const color = ICON_COLORS[name];
  const detail = mixColors(color.vivid, color.deep, 0.3);
  const parts = SHAPES[name];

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
        }
      })}
    </Svg>
  );
}
