import { type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { CARD_COLORS, cardColorOf, CardInk, Radius, Spacing } from '@/constants/theme';

type Props = {
  /** The course's or project's id: picks the colour and the doodle. */
  id: string;
  children: ReactNode;
  onPress?: () => void;
  /** Long press on the phone; right click on a computer. */
  onLongPress?: () => void;
  /** A button at the bottom right, e.g. PlayButton (kept apart from the card's own press). */
  action?: ReactNode;
  /** A line below the content with its own links (also apart from the card's press). */
  footer?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const PAD = Spacing.three + Spacing.one;
const PLAY_SIZE = 48;

/**
 * A bright card for a course or project: a pastel colour, a big line doodle
 * peeking in at the top right, and dark text. Used by the Courses and Focus
 * tabs, so both look alike. The card's content is one pressable area; the
 * action button and footer sit beside it (a button inside a button is not
 * allowed on the web).
 */
export function ColorCard({
  id,
  children,
  onPress,
  onLongPress,
  action,
  footer,
  accessibilityLabel,
  accessibilityHint,
  style,
}: Props) {
  const color = CARD_COLORS[cardColorOf(id)];
  const doodle = doodleOf(id);
  // Right click opens the same as a long press; the browser's own menu is
  // not shown. (`onContextMenu` exists only on the web, so it is not in the
  // React Native types: hence the cast.)
  const contextMenu =
    Platform.OS === 'web' && onLongPress
      ? ({
          onContextMenu: (event: { preventDefault: () => void }) => {
            event.preventDefault();
            onLongPress();
          },
        } as object)
      : {};
  const room = action ? { paddingRight: PAD + PLAY_SIZE + Spacing.two } : null;
  const interactive = onPress !== undefined || onLongPress !== undefined;
  return (
    <View style={[styles.card, { backgroundColor: color.fill }, style]}>
      <View pointerEvents="none" style={styles.doodle}>
        <Doodle kind={doodle} color={color.deep} />
      </View>
      {interactive ? (
        <Pressable
          onPress={onPress}
          onLongPress={onLongPress}
          delayLongPress={400}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          accessibilityActions={onLongPress ? [{ name: 'longpress' }] : undefined}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
          }}
          {...contextMenu}
          style={({ pressed }) => [styles.content, room, pressed && styles.pressed]}>
          {children}
        </Pressable>
      ) : (
        <View style={[styles.content, room]}>{children}</View>
      )}
      {footer && <View style={[styles.footer, room]}>{footer}</View>}
      {action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

/** A small rounded label on a coloured card, e.g. "3 / 12 lessons". */
export function CardChip({ label }: { label: string }) {
  return (
    <View style={styles.chip}>
      <ThemedText type="small" style={styles.chipText} numberOfLines={1}>
        {label}
      </ThemedText>
    </View>
  );
}

/** A thin progress bar in the card's ink, 0..1. */
export function CardProgress({ value }: { value: number }) {
  const width = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width }]} />
    </View>
  );
}

/** The round dark ▶ button on a coloured card. */
export function PlayButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.play, pressed && styles.playPressed]}>
      <Svg width={18} height={18} viewBox="0 0 18 18">
        <Path
          d="M5 3.2v11.6a.8.8 0 0 0 1.2.7l9.3-5.8a.8.8 0 0 0 0-1.4L6.2 2.5A.8.8 0 0 0 5 3.2z"
          fill={CardInk.onButton}
        />
      </Svg>
    </Pressable>
  );
}

/**
 * Text in the card's dark ink: 'title' (big and bold), 'headline' (larger,
 * for the big course slides), 'label' (small capitals above a headline) or
 * 'soft' (secondary).
 */
export function CardText({
  kind = 'title',
  children,
  numberOfLines,
}: {
  kind?: 'title' | 'headline' | 'label' | 'soft';
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <ThemedText
      type={kind === 'soft' ? 'small' : undefined}
      numberOfLines={numberOfLines}
      style={kind === 'soft' ? { color: CardInk.soft } : styles[kind]}>
      {children}
    </ThemedText>
  );
}

/** A wide dark button on a coloured card, e.g. "Start lesson ›" on a course slide. */
export function CardButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.cardButton, pressed && styles.playPressed]}>
      <ThemedText style={styles.cardButtonText}>{label}</ThemedText>
    </Pressable>
  );
}

type DoodleKind = 'curl' | 'rings' | 'waves';

function doodleOf(id: string): DoodleKind {
  const kinds: DoodleKind[] = ['curl', 'rings', 'waves'];
  return kinds[(id.charCodeAt(id.length - 1) || 0) % kinds.length];
}

/** Thin line drawings in the card's deep colour, partly cut off by the card's corner. */
function Doodle({ kind, color }: { kind: DoodleKind; color: string }) {
  const line = { stroke: color, strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const };
  return (
    <Svg width={130} height={130} viewBox="0 0 130 130">
      {kind === 'curl' && (
        <>
          <Circle cx={92} cy={46} r={52} fill={color} opacity={0.35} />
          <Path d="M60 30c14-18 34-6 24 6-8 9-20-2-8-12 12-10 30-4 34 10" {...line} />
        </>
      )}
      {kind === 'rings' && (
        <>
          <Circle cx={100} cy={34} r={56} {...line} opacity={0.7} />
          <Circle cx={100} cy={34} r={38} {...line} opacity={0.7} />
          <Circle cx={100} cy={34} r={20} fill={color} opacity={0.45} />
        </>
      )}
      {kind === 'waves' && (
        <>
          <Path d="M30 30c12-10 24 10 36 0s24 10 36 0 24 10 36 0" {...line} />
          <Path d="M30 52c12-10 24 10 36 0s24 10 36 0 24 10 36 0" {...line} opacity={0.7} />
          <Path d="M30 74c12-10 24 10 36 0s24 10 36 0 24 10 36 0" {...line} opacity={0.45} />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.sheet, overflow: 'hidden' },
  content: { flexGrow: 1, padding: PAD, gap: Spacing.two },
  footer: { paddingHorizontal: PAD, paddingBottom: PAD },
  action: { position: 'absolute', right: PAD, bottom: PAD },
  pressed: { opacity: 0.85 },
  doodle: { position: 'absolute', top: -10, right: -10 },
  chip: {
    backgroundColor: CardInk.chip,
    borderRadius: 999,
    paddingHorizontal: Spacing.two + Spacing.one,
    paddingVertical: 3,
  },
  chipText: { color: CardInk.text, fontWeight: 600 },
  title: { color: CardInk.text, fontSize: 22, lineHeight: 28, fontWeight: 700 },
  headline: { color: CardInk.text, fontSize: 26, lineHeight: 34, fontWeight: 700 },
  label: {
    color: CardInk.soft,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cardButton: {
    backgroundColor: CardInk.button,
    borderRadius: 999,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  cardButtonText: { color: CardInk.onButton, fontSize: 16, lineHeight: 24, fontWeight: 600 },
  track: { height: 6, borderRadius: 3, backgroundColor: CardInk.chip, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: CardInk.text },
  play: {
    width: PLAY_SIZE,
    height: PLAY_SIZE,
    borderRadius: PLAY_SIZE / 2,
    backgroundColor: CardInk.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPressed: { opacity: 0.8, transform: [{ scale: 0.95 }] },
});
