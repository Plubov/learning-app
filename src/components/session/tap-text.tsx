import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { glossSentences } from '@/lib/ai';
import { batchFor, GLOSS_LIMITS, loadGlosses, tapPieces, type SentenceGloss } from '@/lib/glosses';
import { useT } from '@/lib/i18n';

type Words = SentenceGloss['words'];

/** What a tapped word shows: its translation, or that it is on its way or failed. */
type Lookup =
  { state: 'loading' } | { state: 'done'; gloss: string | null } | { state: 'failed'; message: string };

type GlossContext = {
  lookup: (sentence: string, word: string) => Lookup;
  /** Makes sure the sentence is translated (asks the AI on the first miss). */
  request: (sentence: string) => void;
  /** Called on every tap, e.g. to read the word and note the hint. */
  onTap?: (word: string) => void;
};

const Context = createContext<GlossContext | null>(null);

type ProviderProps = {
  /** The course whose language the translations are in. */
  courseId?: string;
  /** All sentences of the session, asked about together on the first miss. */
  sentences: readonly string[];
  /** Fixed translations instead of the database (the design preview). */
  sample?: ReadonlyMap<string, Words>;
  onTap?: (word: string) => void;
  children: ReactNode;
};

/**
 * Lets the Korean words below it be tapped for their translation. When the
 * session starts, the stored translations of its sentences are read, and
 * the ones still missing are asked of the AI at once in the background (one
 * call), so a tap rarely has to wait. A sentence that is still missing when
 * tapped is asked again then.
 */
export function GlossProvider({ courseId, sentences, sample, onTap, children }: ProviderProps) {
  const [known, setKnown] = useState<ReadonlyMap<string, Words>>(() => sample ?? new Map());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<ReadonlyMap<string, string>>(new Map());
  // Sentences being read or translated right now (not asked twice).
  const asked = useRef(new Set<string>());
  // Always the latest, for the request callback.
  const knownRef = useRef(known);
  useEffect(() => {
    knownRef.current = known;
  }, [known]);

  /** Asks the AI for `batch` (all marked as asked and busy) and reads the result. */
  const translate = useCallback(
    (batch: readonly string[]) => {
      if (!courseId) return;
      const done = () => setBusy((current) => new Set([...current].filter((s) => !batch.includes(s))));
      glossSentences(courseId, [...batch])
        .then(() => loadGlosses(courseId, batch))
        .then(
          (found) => {
            // A sentence the server left out is asked again on the next tap.
            batch.forEach((s) => asked.current.delete(s));
            setKnown((current) => new Map([...current, ...found]));
            setFailed(
              (current) =>
                new Map([...current, ...batch.filter((s) => !found.has(s)).map((s) => [s, ''] as const)]),
            );
            done();
          },
          (reason: unknown) => {
            const message = reason instanceof Error ? reason.message : String(reason);
            // Asked again on the next tap.
            batch.forEach((s) => asked.current.delete(s));
            setFailed((current) => new Map([...current, ...batch.map((s) => [s, message] as const)]));
            done();
          },
        );
    },
    [courseId],
  );

  useEffect(() => {
    if (sample || !courseId || sentences.length === 0) return;
    let active = true;
    // Until the stored ones are read, a tap waits instead of asking the AI.
    // (Shown as "Translating…": not known and not failed yet.)
    sentences.forEach((s) => asked.current.add(s));
    loadGlosses(courseId, sentences).then(
      (found) => {
        if (!active) return;
        setKnown((current) => new Map([...current, ...found]));
        found.forEach((_, s) => asked.current.delete(s));
        const missing = sentences.filter((s) => !found.has(s));
        const batch = missing.slice(0, GLOSS_LIMITS.sentences);
        // Beyond one call's limit: asked when tapped.
        missing.slice(GLOSS_LIMITS.sentences).forEach((s) => asked.current.delete(s));
        setBusy(new Set(batch));
        if (batch.length > 0) translate(batch);
      },
      () => {
        // Not shown here: a tap asks again and shows an error then.
        sentences.forEach((s) => asked.current.delete(s));
        if (active) setBusy(new Set());
      },
    );
    return () => {
      active = false;
    };
  }, [courseId, sentences, sample, translate]);

  const request = useCallback(
    (sentence: string) => {
      if (sample || !courseId) return;
      if (knownRef.current.has(sentence) || asked.current.has(sentence)) return;
      const batch = batchFor(
        sentence,
        sentences,
        new Set([...knownRef.current.keys(), ...asked.current]),
        GLOSS_LIMITS.sentences,
      );
      batch.forEach((s) => asked.current.add(s));
      setBusy((current) => new Set([...current, ...batch]));
      setFailed((current) => new Map([...current].filter(([s]) => !batch.includes(s))));
      translate(batch);
    },
    [courseId, sentences, sample, translate],
  );

  const value = useMemo<GlossContext>(
    () => ({
      lookup: (sentence, word) => {
        const words = known.get(sentence);
        if (words) return { state: 'done', gloss: words.find((w) => w.word === word)?.gloss ?? null };
        const message = failed.get(sentence);
        // '' : the server left the sentence out; it is asked again on the next tap.
        if (message === '') return { state: 'done', gloss: null };
        if (message !== undefined) return { state: 'failed', message };
        return busy.has(sentence) || (!sample && courseId)
          ? { state: 'loading' }
          : { state: 'done', gloss: null };
      },
      request,
      onTap,
    }),
    [known, failed, busy, request, onTap, sample, courseId],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** True inside a GlossProvider: Korean words can be tapped. */
export function useGlossActive(): boolean {
  return useContext(Context) !== null;
}

type Tapped = { sentence: string; word: string };

/**
 * The tapped word of one text block and the box with its translation.
 * `words(text)` gives the text with its Korean words tappable, to put inside
 * a Text; `box` goes under the block. Without a GlossProvider (a course that
 * is not Korean) the text stays plain and there is no box.
 */
export function useTapWords() {
  const context = useContext(Context);
  const theme = useTheme();
  const { t } = useT();
  const [tapped, setTapped] = useState<Tapped | null>(null);

  const words = (text: string, style?: StyleProp<TextStyle>): ReactNode => {
    if (!context) return text;
    return tapPieces(text).map((piece, i) => {
      if (piece.word === undefined || piece.sentence === undefined) return piece.text;
      const { sentence, word } = piece;
      const on = tapped?.sentence === sentence && tapped.word === word;
      return (
        <Text
          key={i}
          suppressHighlighting
          accessibilityRole="button"
          accessibilityHint={t('gloss.hint')}
          onPress={() => {
            setTapped(on ? null : { sentence, word });
            if (!on) {
              context.request(sentence);
              context.onTap?.(word);
            }
          }}
          style={[
            style,
            styles.word,
            { textDecorationColor: theme.textSecondary },
            on && { backgroundColor: theme.tintSoft },
          ]}>
          {piece.text}
        </Text>
      );
    });
  };

  let box: ReactNode = null;
  if (context && tapped) {
    const found = context.lookup(tapped.sentence, tapped.word);
    box = (
      <View
        style={[styles.box, { backgroundColor: theme.backgroundElement, borderColor: theme.tint }]}
        accessibilityLiveRegion="polite">
        <ThemedText style={[styles.boxWord, { color: theme.tint }]}>{tapped.word}</ThemedText>
        {found.state === 'done' ? (
          <ThemedText style={styles.boxGloss}>{found.gloss ?? t('gloss.none')}</ThemedText>
        ) : found.state === 'loading' ? (
          <ThemedText themeColor="textSecondary" style={styles.boxGloss}>
            {t('gloss.loading')}
          </ThemedText>
        ) : (
          <ThemedText style={[styles.boxGloss, { color: theme.danger }]}>{found.message}</ThemedText>
        )}
      </View>
    );
  }
  return { words, box };
}

/** A text whose Korean words can be tapped, with the translation box under it. */
export function TapText({
  text,
  style,
  secondary,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  /** In the quieter text colour. */
  secondary?: boolean;
}) {
  const { words, box } = useTapWords();
  const line = (
    <ThemedText style={style} themeColor={secondary ? 'textSecondary' : undefined}>
      {words(text, style)}
    </ThemedText>
  );
  if (!box) return line;
  return (
    <View style={styles.block}>
      {line}
      {box}
    </View>
  );
}

const styles = StyleSheet.create({
  word: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    borderRadius: Radius.control,
  },
  block: { gap: Spacing.two },
  box: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
    borderLeftWidth: 3,
    alignSelf: 'flex-start',
  },
  boxWord: { fontSize: 17, lineHeight: 24, fontWeight: 700 },
  boxGloss: { fontSize: 17, lineHeight: 24 },
});

/**
 * A text of several parts (the learner's language mixed with the language
 * being learned): the parts in the language being learned are shown in
 * `targetStyle` with tappable words, the translation box under the block.
 */
export function TapParts({
  parts,
  style,
  targetStyle,
}: {
  parts: readonly { text: string; target: boolean }[];
  style?: StyleProp<TextStyle>;
  targetStyle?: StyleProp<TextStyle>;
}) {
  const { words, box } = useTapWords();
  const line = (
    <ThemedText style={style}>
      {parts.map((part, i) =>
        part.target ? (
          <ThemedText key={i} style={[style, targetStyle]}>
            {words(part.text, [style, targetStyle])}
          </ThemedText>
        ) : (
          part.text
        ),
      )}
    </ThemedText>
  );
  if (!box) return line;
  return (
    <View style={styles.block}>
      {line}
      {box}
    </View>
  );
}
