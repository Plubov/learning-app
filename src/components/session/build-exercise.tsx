import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/button';
import { OptionCard, type OptionState } from '@/components/session/option-card';
import { TapText } from '@/components/session/tap-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { sentenceMatches } from '@/lib/exercises';
import { useT } from '@/lib/i18n';
import { insertionIndex, isOver, placeAt, type TileBox } from '@/lib/tile-order';

/** A word tile moving between the bank and the sentence: on-screen movement, so ease-in-out. */
const FLIGHT = { duration: 260, easing: Easing.bezier(0.77, 0, 0.175, 1) };
/** A dragged tile let go settling into its place: it is already moving, so a strong ease-out. */
const SETTLE = { duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1) };
/** A tile let go where it cannot go springs back. */
const SNAP_BACK = { duration: 400, dampingRatio: 0.8 };
/** How long the other tiles of the line slide after a change. */
const SLIDE_MS = 320;
/** A press that ends a drag is not a tap. */
const TAP_AFTER_DRAG_MS = 350;

type Row = 'line' | 'bank';

/** A drawn view, which can be measured. */
type Drawn = ComponentRef<typeof View>;

/** Where a view is on the screen (window coordinates), once it is drawn. */
function measure(view: Drawn | null | undefined): Promise<TileBox | null> {
  return new Promise((resolve) => {
    if (!view) return resolve(null);
    view.measureInWindow((x: number, y: number, width: number, height: number) =>
      resolve({ x, y, width, height }),
    );
  });
}

/**
 * One word tile: tapped, it moves to the other row; dragged, it follows the
 * finger and is put where it is let go (`onDrop` says whether it moved;
 * otherwise it springs back).
 */
function DragTile({
  label,
  state,
  disabled,
  hidden,
  onTap,
  onDrop,
  onLift,
}: {
  label: string;
  state: OptionState;
  disabled: boolean;
  /** Invisible but keeping its place (while its copy flies). */
  hidden?: boolean;
  onTap: () => void;
  /** Where the finger let go (window coordinates); resolves to true when the tile moved. */
  onDrop: (fingerX: number, fingerY: number, tile: TileBox | null) => Promise<boolean>;
  onLift: () => void;
}) {
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const [lifted, setLifted] = useState(false);
  const droppedAt = useRef(0);
  const view = useRef<Drawn>(null);

  function lift() {
    setLifted(true);
    onLift();
  }

  async function drop(fingerX: number, fingerY: number) {
    droppedAt.current = Date.now();
    // Measured while still where the finger left it.
    const moved = await onDrop(fingerX, fingerY, await measure(view.current));
    setLifted(false);
    if (moved) {
      // Its new place shows it (a copy flies there from the finger).
      dx.set(0);
      dy.set(0);
    } else {
      dx.set(withSpring(0, SNAP_BACK));
      dy.set(withSpring(0, SNAP_BACK));
    }
  }

  const pan = usePanGesture({
    enabled: !disabled,
    // A tap moves less than this, so taps stay taps.
    minDistance: 6,
    onActivate: () => {
      'worklet';
      scheduleOnRN(lift);
    },
    onUpdate: (event) => {
      'worklet';
      dx.set(event.translationX);
      dy.set(event.translationY);
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(drop, event.absoluteX, event.absoluteY);
    },
  });

  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() }, { translateY: dy.get() }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[follow, lifted && styles.lifted, hidden && styles.hidden]}>
        <View ref={view} collapsable={false}>
          <OptionCard
            compact
            label={label}
            state={state}
            lifted={lifted}
            disabled={disabled}
            onPress={() => {
              // The press that ends a drag on the web is not a tap.
              if (Date.now() - droppedAt.current > TAP_AFTER_DRAG_MS) onTap();
            }}
          />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Building a sentence from word tiles: tap a tile to put it at the end of
 * the sentence (tap a placed one to take it back), or drag it to the place
 * in the sentence where it belongs (or back to the bank). A tile flies to
 * its new place: a copy moves above the rows while the tile itself is
 * hidden until it lands. Right after a change the other words of the
 * sentence slide to their new places (only then, so the line does not
 * trail behind when the page around it moves). With reduced motion tiles
 * jump instead of flying. Places are measured on the screen when needed.
 */
export function BuildExercise({
  prompt,
  tiles,
  answer,
  alternatives,
  given,
  onAnswer,
}: {
  prompt: string;
  tiles: string[];
  answer: string;
  alternatives: string[];
  /** The answer given, once there is one; the exercise is then locked. */
  given: string | null;
  onAnswer: (value: string, correct: boolean) => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  const reduced = useReducedMotion();
  // Positions in `tiles`, in sentence order (a word can occur twice).
  const [chosen, setChosen] = useState<number[]>([]);
  // The tile in the air, if any; `toLine`: on its way into the sentence.
  const [flying, setFlying] = useState<{ index: number; toLine: boolean } | null>(null);
  // While true, the tiles of the line slide to new places.
  const [sliding, setSliding] = useState(false);
  // The row a tile is dragged from, drawn above the other row.
  const [dragFrom, setDragFrom] = useState<Row | null>(null);
  // The tile being dragged, drawn above every other tile.
  const [held, setHeld] = useState<number | null>(null);
  const locked = given !== null;
  const words = chosen.map((index) => tiles[index]);
  // Always the latest order, for measuring during a drop.
  const order = useRef(chosen);
  useEffect(() => {
    order.current = chosen;
  }, [chosen]);

  const exercise = useRef<Drawn>(null);
  const line = useRef<Drawn>(null);
  const inLine = useRef(new Map<number, Drawn>());
  const inBank = useRef(new Map<number, Drawn>());
  // The tile whose (new) place in the sentence is not drawn yet; it flies there when it is.
  const waiting = useRef<{ index: number; from: TileBox; curve: typeof FLIGHT } | null>(null);
  const slideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const flight = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));

  function slide() {
    if (reduced) return;
    setSliding(true);
    if (slideTimer.current) clearTimeout(slideTimer.current);
    slideTimer.current = setTimeout(() => setSliding(false), SLIDE_MS);
  }

  function land(index: number) {
    setFlying((current) => (current?.index === index ? null : current));
  }

  /** Flies the copy of tile `index` between two places on the screen. */
  async function fly(index: number, from: TileBox, to: TileBox, curve = FLIGHT) {
    const origin = await measure(exercise.current);
    if (!origin) return land(index);
    x.set(withSequence(withTiming(from.x - origin.x, { duration: 0 }), withTiming(to.x - origin.x, curve)));
    y.set(
      withSequence(
        withTiming(from.y - origin.y, { duration: 0 }),
        withTiming(to.y - origin.y, curve, (finished) => {
          if (finished) scheduleOnRN(land, index);
        }),
      ),
    );
  }

  /**
   * Puts tile `index` at `position` in the line; it flies there from `from`
   * once its place is drawn (`curve`: SETTLE after a drag).
   */
  async function intoLine(index: number, position: number, from: TileBox | null, curve = FLIGHT) {
    const origin = await measure(exercise.current);
    setChosen((current) => placeAt(current, index, position));
    slide();
    if (reduced || !from || !origin) return;
    // The copy starts where the tile was, until the flight begins.
    x.set(from.x - origin.x);
    y.set(from.y - origin.y);
    waiting.current = { index, from, curve };
    setFlying({ index, toLine: true });
    // If its place does not move, no new layout comes: show it anyway.
    setTimeout(() => {
      if (waiting.current?.index !== index) return;
      waiting.current = null;
      land(index);
    }, SLIDE_MS);
  }

  /** Takes tile `index` out of the line; it flies to its place in the bank from `from`. */
  async function outOfLine(index: number, from: TileBox | null, curve = FLIGHT) {
    setChosen((current) => current.filter((other) => other !== index));
    slide();
    if (waiting.current?.index === index) waiting.current = null;
    const to = await measure(inBank.current.get(index));
    if (reduced || !from || !to) return;
    setFlying({ index, toLine: false });
    await fly(index, from, to, curve);
  }

  /** A tile of the line got its (new) place: the waiting copy flies there. */
  async function drawnInLine(index: number) {
    const pending = waiting.current;
    if (pending?.index !== index) return;
    waiting.current = null;
    const to = await measure(inLine.current.get(index));
    if (to) await fly(index, pending.from, to, pending.curve);
    else land(index);
  }

  /** A tile of `row` let go at the finger's place; true when it found a new place. */
  async function dropped(row: Row, index: number, fingerX: number, fingerY: number, tile: TileBox | null) {
    setDragFrom(null);
    setHeld(null);
    const area = await measure(line.current);
    if (area && isOver(area, fingerX, fingerY)) {
      const others = order.current.filter((other) => other !== index);
      const boxes = await Promise.all(others.map((other) => measure(inLine.current.get(other))));
      const position = insertionIndex(boxes, fingerX, fingerY);
      // Let go where it already was.
      if (row === 'line' && order.current.indexOf(index) === position) return false;
      await intoLine(index, position, tile, SETTLE);
      return true;
    }
    if (row === 'line') {
      await outOfLine(index, tile, SETTLE);
      return true;
    }
    return false;
  }

  const lineSlide = sliding ? LinearTransition.duration(SLIDE_MS - 60).easing(FLIGHT.easing) : undefined;

  return (
    <View ref={exercise} style={styles.exercise}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.instruction}>
        {t('ex.build')}
      </ThemedText>
      <TapText text={prompt} style={styles.prompt} />

      <View
        ref={line}
        style={[styles.sentence, { borderColor: theme.border }, dragFrom === 'line' && styles.lifted]}>
        {chosen.map((index) => (
          <Animated.View
            key={index}
            // The tile that moved goes straight to its new place (hidden while
            // its copy flies there); only the others slide.
            layout={flying?.index === index ? undefined : lineSlide}
            onLayout={() => drawnInLine(index)}
            style={held === index && styles.lifted}>
            <View
              ref={(node) => {
                if (node) inLine.current.set(index, node);
                else inLine.current.delete(index);
              }}
              collapsable={false}>
              <DragTile
                label={tiles[index]}
                state="selected"
                disabled={locked}
                hidden={flying?.index === index && flying.toLine}
                onTap={async () => outOfLine(index, await measure(inLine.current.get(index)))}
                onLift={() => {
                  setDragFrom('line');
                  setHeld(index);
                }}
                onDrop={(fx, fy, tile) => dropped('line', index, fx, fy, tile)}
              />
            </View>
          </Animated.View>
        ))}
      </View>

      <View style={[styles.bank, dragFrom === 'bank' && styles.lifted]}>
        {tiles.map((tile, index) => {
          const away = chosen.includes(index) || (flying?.index === index && !flying.toLine);
          return (
            <View
              key={index}
              ref={(node) => {
                if (node) inBank.current.set(index, node);
                else inBank.current.delete(index);
              }}
              collapsable={false}
              style={held === index && styles.lifted}>
              <DragTile
                label={tile}
                state={away ? 'done' : 'idle'}
                disabled={locked || away}
                onTap={async () =>
                  intoLine(index, order.current.length, await measure(inBank.current.get(index)))
                }
                onLift={() => {
                  setDragFrom('bank');
                  setHeld(index);
                }}
                onDrop={(fx, fy, box) => dropped('bank', index, fx, fy, box)}
              />
            </View>
          );
        })}
      </View>

      {flying && (
        <Animated.View pointerEvents="none" style={[styles.flying, flight]}>
          <OptionCard
            compact
            label={tiles[flying.index]}
            state={flying.toLine ? 'selected' : 'idle'}
            onPress={() => {}}
          />
        </Animated.View>
      )}

      {!locked && (
        <Button
          title={t('common.check')}
          disabled={chosen.length === 0}
          onPress={() => onAnswer(words.join(' '), sentenceMatches(words, answer, alternatives))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  exercise: { gap: Spacing.three },
  instruction: { textTransform: 'uppercase', letterSpacing: 0.5 },
  prompt: { fontSize: 22, lineHeight: 32, fontWeight: 600 },
  sentence: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    minHeight: 64,
    paddingVertical: Spacing.two,
    borderBottomWidth: 2,
  },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, justifyContent: 'center' },
  hidden: { opacity: 0 },
  lifted: { position: 'relative', zIndex: 10 },
  flying: { position: 'absolute', left: 0, top: 0, zIndex: 20 },
});
