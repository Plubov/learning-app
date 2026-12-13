import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/button';
import { OptionCard, type OptionState } from '@/components/session/option-card';
import { TapText, useTapWords } from '@/components/session/tap-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { sentenceMatches, type Exercise, type MatchPair } from '@/lib/exercises';

/**
 * One component per kind of exercise. Each shows the task, takes the
 * learner's answer and reports it once through `onAnswer`; the practice
 * session around them shows the feedback and moves on.
 */

/** The small line above a task that says what to do. */
function Instruction({ children }: { children: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.instruction}>
      {children}
    </ThemedText>
  );
}

type AnswerProps = {
  /** The answer given, once there is one; the exercise is then locked. */
  given: string | null;
  onAnswer: (given: string, correct: boolean) => void;
};

/** Multiple choice. Also used for listening, where `onListen` replays the word. */
export function ChoiceExercise({
  instruction,
  prompt,
  translation,
  options,
  answer,
  onListen,
  given,
  onAnswer,
}: AnswerProps & {
  instruction: string;
  prompt?: string;
  /** The prompt in the learner's language, shown after answering ('' for none). */
  translation?: string;
  options: string[];
  answer: string;
  onListen?: () => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  function stateOf(option: string): OptionState {
    if (given === null) return 'idle';
    if (option === answer) return 'correct';
    return option === given ? 'wrong' : 'done';
  }
  return (
    <View style={styles.exercise}>
      <Instruction>{instruction}</Instruction>
      {prompt !== undefined && <TapText text={prompt} style={styles.prompt} />}
      {/* Shown only after answering: before, it would give the answer away. */}
      {given !== null && translation && <ThemedText themeColor="textSecondary">{translation}</ThemedText>}
      {onListen && (
        <Pressable
          onPress={onListen}
          accessibilityRole="button"
          accessibilityLabel={t('ex.playAgain')}
          style={({ pressed }) => [
            styles.listen,
            { backgroundColor: theme.tint },
            pressed && styles.pressed,
          ]}>
          <ThemedText style={styles.listenIcon}>🔊</ThemedText>
        </Pressable>
      )}
      <View style={styles.options}>
        {options.map((option, index) => (
          <OptionCard
            key={option}
            label={option}
            marker={String.fromCharCode(65 + index)}
            state={stateOf(option)}
            disabled={given !== null}
            onPress={() => onAnswer(option, option === answer)}
          />
        ))}
      </View>
    </View>
  );
}

/** Where a tile sits, relative to its row or to the exercise. */
type Box = { x: number; y: number };

/** A word tile moving between the bank and the sentence: on-screen movement, so ease-in-out. */
const FLIGHT = { duration: 260, easing: Easing.bezier(0.77, 0, 0.175, 1) };

/**
 * Building a sentence: tap word tiles into order; tap a placed one to take
 * it back. A tapped tile flies to its new place (a copy of it moves above
 * the rows while the tile itself is hidden at both ends until it lands), and
 * the words after a removed one slide up. With reduced motion it just jumps.
 */
export function BuildExercise({
  prompt,
  tiles,
  answer,
  alternatives,
  given,
  onAnswer,
}: AnswerProps & { prompt: string; tiles: string[]; answer: string; alternatives: string[] }) {
  const theme = useTheme();
  const { t } = useT();
  const reduced = useReducedMotion();
  // Positions in `tiles`, in the order they were tapped (a word can occur twice).
  const [chosen, setChosen] = useState<number[]>([]);
  // The tile in the air, if any; `toLine`: on its way into the sentence.
  const [flying, setFlying] = useState<{ index: number; toLine: boolean } | null>(null);
  const locked = given !== null;
  const words = chosen.map((index) => tiles[index]);

  // Layout, measured as it happens: the two rows in the exercise, the tiles in their row.
  const rows = useRef<{ line: Box; bank: Box }>({ line: { x: 0, y: 0 }, bank: { x: 0, y: 0 } });
  const inLine = useRef(new Map<number, Box>());
  const inBank = useRef(new Map<number, Box>());
  // The tile whose place in the sentence is not measured yet; it starts flying when it is.
  const waiting = useRef<{ index: number; from: Box } | null>(null);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const flight = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));

  const at = (row: Box, tile: Box | undefined): Box | null =>
    tile ? { x: row.x + tile.x, y: row.y + tile.y } : null;

  function land(index: number) {
    setFlying((current) => (current?.index === index ? null : current));
  }

  function fly(index: number, from: Box, to: Box) {
    x.set(withSequence(withTiming(from.x, { duration: 0 }), withTiming(to.x, FLIGHT)));
    y.set(
      withSequence(
        withTiming(from.y, { duration: 0 }),
        withTiming(to.y, FLIGHT, (finished) => {
          if (finished) scheduleOnRN(land, index);
        }),
      ),
    );
  }

  function place(index: number) {
    setChosen([...chosen, index]);
    const from = at(rows.current.bank, inBank.current.get(index));
    if (reduced || !from) return;
    x.set(from.x);
    y.set(from.y);
    waiting.current = { index, from };
    setFlying({ index, toLine: true });
  }

  function takeBack(index: number) {
    setChosen(chosen.filter((other) => other !== index));
    const from = at(rows.current.line, inLine.current.get(index));
    const to = at(rows.current.bank, inBank.current.get(index));
    inLine.current.delete(index);
    if (waiting.current?.index === index) waiting.current = null;
    if (reduced || !from || !to) return;
    x.set(from.x);
    y.set(from.y);
    setFlying({ index, toLine: false });
    fly(index, from, to);
  }

  function measuredInLine(index: number, box: Box) {
    inLine.current.set(index, box);
    const pending = waiting.current;
    if (pending?.index !== index) return;
    waiting.current = null;
    fly(index, pending.from, { x: rows.current.line.x + box.x, y: rows.current.line.y + box.y });
  }

  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.build')}</Instruction>
      <TapText text={prompt} style={styles.prompt} />

      <View
        style={[styles.sentence, { borderColor: theme.border }]}
        onLayout={(event) => (rows.current.line = event.nativeEvent.layout)}>
        {chosen.map((index) => (
          <Animated.View
            key={index}
            layout={reduced ? undefined : LinearTransition.duration(200).easing(FLIGHT.easing)}
            onLayout={(event) => measuredInLine(index, event.nativeEvent.layout)}
            style={flying?.index === index && flying.toLine && styles.hidden}>
            <OptionCard
              compact
              label={tiles[index]}
              state="selected"
              disabled={locked}
              onPress={() => takeBack(index)}
            />
          </Animated.View>
        ))}
      </View>

      <View style={styles.bank} onLayout={(event) => (rows.current.bank = event.nativeEvent.layout)}>
        {tiles.map((tile, index) => {
          const away = chosen.includes(index) || (flying?.index === index && !flying.toLine);
          return (
            <View key={index} onLayout={(event) => inBank.current.set(index, event.nativeEvent.layout)}>
              <OptionCard
                compact
                label={tile}
                state={away ? 'done' : 'idle'}
                disabled={locked || away}
                onPress={() => place(index)}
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

/**
 * Filling a gap: the sentence with its gap marked, the options below as
 * tiles. Tapping one puts it into the gap and checks it at once; the
 * sentence's translation helps to know what is meant.
 */
export function ClozeExercise({
  prompt,
  options,
  answer,
  translation,
  given,
  onAnswer,
}: AnswerProps & { prompt: string; options: string[]; answer: string; translation: string }) {
  const theme = useTheme();
  const { t } = useT();
  const [before, after = ''] = prompt.split('___');
  const filled = given ?? null;
  const gapColor = filled === null ? theme.tint : filled === answer ? theme.success : theme.danger;
  const tap = useTapWords();

  function stateOf(option: string): OptionState {
    if (given === null) return 'idle';
    if (option === answer) return 'correct';
    return option === given ? 'wrong' : 'done';
  }

  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.cloze')}</Instruction>
      <ThemedText style={styles.prompt}>
        {tap.words(before, styles.prompt)}
        <ThemedText style={[styles.prompt, styles.gap, { color: gapColor, textDecorationColor: gapColor }]}>
          {filled === null ? '   ' : ` ${filled} `}
        </ThemedText>
        {tap.words(after, styles.prompt)}
      </ThemedText>
      {tap.box}
      {translation !== '' && <ThemedText themeColor="textSecondary">{translation}</ThemedText>}
      {given !== null && given !== answer && (
        <ThemedText style={[styles.prompt, { color: theme.success }]}>{before + answer + after}</ThemedText>
      )}
      <View style={styles.bank}>
        {options.map((option) => (
          <OptionCard
            key={option}
            compact
            label={option}
            state={stateOf(option)}
            disabled={given !== null}
            onPress={() => onAnswer(option, option === answer)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Matching pairs: tap a term on the left and its meaning on the right.
 * `onPair` reports every attempt (for the learning record and the sound);
 * `onDone` is called once all pairs are found, with the number of misses.
 */
export function MatchExercise({
  pairs,
  meanings,
  onPair,
  onDone,
}: {
  pairs: MatchPair[];
  meanings: string[];
  onPair: (pair: MatchPair, givenMeaning: string, correct: boolean) => void;
  onDone: (mistakes: number) => void;
}) {
  const { t } = useT();
  const [term, setTerm] = useState<string | null>(null); // selected on the left
  const [meaning, setMeaning] = useState<string | null>(null); // selected on the right
  const [matched, setMatched] = useState<string[]>([]); // item ids
  const [missed, setMissed] = useState<{ term: string; meaning: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);

  function attempt(nextTerm: string | null, nextMeaning: string | null) {
    setMissed(null);
    if (nextTerm === null || nextMeaning === null) {
      setTerm(nextTerm);
      setMeaning(nextMeaning);
      return;
    }
    const pair = pairs.find((candidate) => candidate.term === nextTerm);
    if (!pair) return;
    const correct = pair.meaning === nextMeaning;
    onPair(pair, nextMeaning, correct);
    setTerm(null);
    setMeaning(null);
    if (correct) {
      const nowMatched = [...matched, pair.itemId];
      setMatched(nowMatched);
      if (nowMatched.length === pairs.length) onDone(mistakes);
    } else {
      setMistakes(mistakes + 1);
      setMissed({ term: nextTerm, meaning: nextMeaning });
    }
  }

  const matchedPairs = pairs.filter((pair) => matched.includes(pair.itemId));
  function stateOf(value: string, side: 'term' | 'meaning'): OptionState {
    if (matchedPairs.some((pair) => pair[side] === value)) return 'done';
    if (missed?.[side] === value) return 'wrong';
    if ((side === 'term' ? term : meaning) === value) return 'selected';
    return 'idle';
  }

  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.match')}</Instruction>
      <View style={styles.columns}>
        <View style={styles.column}>
          {pairs.map((pair) => (
            <OptionCard
              key={pair.itemId}
              label={pair.term}
              state={stateOf(pair.term, 'term')}
              disabled={matched.includes(pair.itemId)}
              onPress={() => attempt(term === pair.term ? null : pair.term, meaning)}
            />
          ))}
        </View>
        <View style={styles.column}>
          {meanings.map((option) => (
            <OptionCard
              key={option}
              label={option}
              state={stateOf(option, 'meaning')}
              disabled={matchedPairs.some((pair) => pair.meaning === option)}
              onPress={() => attempt(term, meaning === option ? null : option)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

/** What an exercise is called in the learning record (`response.exercise`). */
export type ExerciseKind = Exercise['kind'];

const styles = StyleSheet.create({
  exercise: { gap: Spacing.three },
  instruction: { textTransform: 'uppercase', letterSpacing: 0.5 },
  prompt: { fontSize: 22, lineHeight: 32, fontWeight: 600 },
  options: { gap: Spacing.two },
  listen: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenIcon: { fontSize: 40, lineHeight: 52 },
  pressed: { opacity: 0.7 },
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
  flying: { position: 'absolute', left: 0, top: 0 },
  gap: { textDecorationLine: 'underline', fontWeight: 700 },
  columns: { flexDirection: 'row', gap: Spacing.three },
  column: { flex: 1, gap: Spacing.two },
});
