import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { KoreanTextField } from '@/components/korean-text-field';
import { useNativeDriver } from '@/components/session/motion';
import { TextField } from '@/components/text-field';
import { TapText, useTapWords } from '@/components/session/tap-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { canListen, startListening, type Listening } from '@/lib/speech-recognition';
import { judgeAnswer } from '@/lib/talk';
import { cleanText } from '@/lib/text';

/**
 * The active exercises: the learner produces the answer instead of picking
 * it. Each reports its answer once through `onAnswer`; the session around
 * them (practice-session.tsx) shows the feedback, records the answer and
 * moves on. `given` is the answer once there is one; the exercise is then
 * locked, and `right` says whether it counted as right (the learner may
 * overrule a typed answer the app did not accept).
 */

type AnswerProps = {
  given: string | null;
  right: boolean | null;
  /** Typing Korean: the Korean keyboard on the web. */
  korean: boolean;
};

/** The small line above a task that says what to do. */
function Instruction({ children }: { children: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.instruction}>
      {children}
    </ThemedText>
  );
}

/** A field to type the answer in, with "Check"; after answering, the answer given. */
function TypedAnswer({
  given,
  right,
  korean,
  placeholder,
  onSubmit,
}: AnswerProps & { placeholder: string; onSubmit: (typed: string) => void }) {
  const theme = useTheme();
  const { t } = useT();
  const [typed, setTyped] = useState('');
  const Field = korean ? KoreanTextField : TextField;
  if (given !== null) {
    return (
      <ThemedView
        type="backgroundElement"
        style={[styles.given, { borderColor: right ? theme.success : theme.danger }]}>
        <ThemedText style={styles.givenText}>{given === '' ? t('ex.nothing') : given}</ThemedText>
      </ThemedView>
    );
  }
  const submit = () => {
    if (cleanText(typed) !== '') onSubmit(cleanText(typed));
  };
  return (
    <>
      <Field
        value={typed}
        onChangeText={setTyped}
        onSubmitEditing={submit}
        placeholder={placeholder}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        submitBehavior="submit"
      />
      <Button title={t('common.check')} onPress={submit} disabled={cleanText(typed) === ''} />
    </>
  );
}

/** A sentence with one gap: the learner types what belongs in it. */
export function GapExercise({
  prompt,
  translation,
  given,
  right,
  korean,
  onAnswer,
}: AnswerProps & {
  prompt: string;
  translation: string;
  onAnswer: (typed: string) => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  const [before, after = ''] = prompt.split('___');
  const gapColor = given === null ? theme.tint : right ? theme.success : theme.danger;
  const tap = useTapWords();
  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.gap')}</Instruction>
      <ThemedText style={styles.prompt}>
        {tap.words(before, styles.prompt)}
        <ThemedText style={[styles.prompt, styles.gap, { color: gapColor, textDecorationColor: gapColor }]}>
          {given === null || given === '' ? '     ' : ` ${given} `}
        </ThemedText>
        {tap.words(after, styles.prompt)}
      </ThemedText>
      {tap.box}
      {translation !== '' && <ThemedText themeColor="textSecondary">{translation}</ThemedText>}
      <TypedAnswer
        given={given}
        right={right}
        korean={korean}
        placeholder={t('ex.gapHere')}
        onSubmit={onAnswer}
      />
    </View>
  );
}

/** A sentence to translate by typing the whole translation. */
export function TranslateExercise({
  prompt,
  given,
  right,
  korean,
  onAnswer,
}: AnswerProps & { prompt: string; onAnswer: (typed: string) => void }) {
  const { t } = useT();
  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.translate')}</Instruction>
      <TapText text={prompt} style={styles.prompt} />
      <TypedAnswer
        given={given}
        right={right}
        korean={korean}
        placeholder={t('ex.yourTranslation')}
        onSubmit={onAnswer}
      />
    </View>
  );
}

/** A short answer typed from memory (a term, a value, a name). */
export function ShortAnswerExercise({
  prompt,
  given,
  right,
  korean,
  onAnswer,
}: AnswerProps & { prompt: string; onAnswer: (typed: string) => void }) {
  const { t } = useT();
  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.type')}</Instruction>
      <TapText text={prompt} style={styles.prompt} />
      <TypedAnswer
        given={given}
        right={right}
        korean={korean}
        placeholder={t('ex.yourAnswer')}
        onSubmit={onAnswer}
      />
    </View>
  );
}

/**
 * One turn of a conversation: the partner's line (read aloud by the
 * session), and the learner's answer, spoken where the browser can
 * recognise speech, or typed. A spoken answer is judged leniently (speech
 * recognition mishears), see talk.ts.
 */
export function TalkExercise({
  scenario,
  partner,
  line,
  lineTranslation,
  answers,
  hint,
  free,
  given,
  right,
  korean,
  lang,
  onReplay,
  onAnswer,
}: AnswerProps & {
  scenario: string;
  partner: string;
  line: string;
  lineTranslation: string;
  answers: string[];
  /** What the learner should say, always shown (unless `free`). */
  hint: string;
  /** Any fitting answer is right; a short note replaces the hint. */
  free?: boolean;
  /** The language being learned, for speech recognition. */
  lang: string;
  onReplay: () => void;
  /** `heard`: what was understood (or typed); `correct` after comparing with the answers. */
  onAnswer: (heard: string, correct: boolean, spoken: boolean) => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  const micAvailable = canListen();
  const [typing, setTyping] = useState(!micAvailable);
  const [showTranslation, setShowTranslation] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const listening = useRef<Listening | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => () => listening.current?.stop(), []);
  // The microphone button breathes while listening.
  useEffect(() => {
    if (!isListening) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver }),
        Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [isListening, pulse]);

  function judge(heard: string[], spoken: boolean) {
    const judgement = judgeAnswer(heard, answers);
    onAnswer(judgement.heard, judgement.correct, spoken);
  }

  function listen() {
    setMicMessage(null);
    const session = startListening(lang, {
      onResult: (alternatives) => {
        listening.current = null;
        judge(alternatives, true);
      },
      onEnd: () => {
        listening.current = null;
        setIsListening(false);
      },
      onError: (reason) => {
        listening.current = null;
        if (reason === 'denied') {
          setMicMessage(t('talk.micDenied'));
          setTyping(true);
        } else {
          setMicMessage(t(reason === 'silence' ? 'talk.silence' : 'talk.micError'));
        }
      },
    });
    if (!session) {
      setTyping(true);
      return;
    }
    listening.current = session;
    setIsListening(true);
  }

  return (
    <View style={styles.exercise}>
      <Instruction>{t('ex.talk')}</Instruction>
      <ThemedText type="small" themeColor="textSecondary">
        🎭 {scenario}
      </ThemedText>
      <View style={styles.bubbleRow}>
        <ThemedView type="backgroundElement" style={styles.bubble}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {partner}
          </ThemedText>
          <TapText text={line} style={styles.line} />
          {showTranslation && <ThemedText themeColor="textSecondary">{lineTranslation}</ThemedText>}
        </ThemedView>
      </View>
      <View style={styles.links}>
        <Pressable onPress={onReplay} accessibilityRole="button" hitSlop={Spacing.two}>
          <ThemedText type="small" style={{ color: theme.tint }}>
            🔊 {t('common.readAloud')}
          </ThemedText>
        </Pressable>
        {!showTranslation && (
          <Pressable
            onPress={() => setShowTranslation(true)}
            accessibilityRole="button"
            hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {t('talk.translate')}
            </ThemedText>
          </Pressable>
        )}
      </View>
      {free ? (
        <View style={[styles.task, { backgroundColor: theme.tintSoft, borderLeftColor: theme.tint }]}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            🗣️ {t('talk.free')}
          </ThemedText>
          <ThemedText>{t('talk.freeText')}</ThemedText>
        </View>
      ) : (
        hint !== '' && (
          <View style={[styles.task, { backgroundColor: theme.tintSoft, borderLeftColor: theme.tint }]}>
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              💡 {t('talk.task')}
            </ThemedText>
            <ThemedText style={styles.taskText}>{hint}</ThemedText>
          </View>
        )
      )}

      {given !== null ? (
        <View style={[styles.bubbleRow, styles.mine]}>
          <View
            style={[
              styles.bubble,
              {
                backgroundColor: right ? theme.successSoft : theme.dangerSoft,
                borderRadius: Radius.card,
              },
            ]}>
            <ThemedText style={styles.line}>{given === '' ? t('ex.nothing') : given}</ThemedText>
          </View>
        </View>
      ) : typing ? (
        <>
          <TypedAnswer
            given={null}
            right={null}
            korean={korean}
            placeholder={t('talk.typeHere')}
            onSubmit={(typed) => judge([typed], false)}
          />
          {micAvailable && (
            <Pressable onPress={() => setTyping(false)} accessibilityRole="button" hitSlop={Spacing.two}>
              <ThemedText type="small" style={{ color: theme.tint }}>
                🎙️ {t('talk.speakInstead')}
              </ThemedText>
            </Pressable>
          )}
        </>
      ) : (
        <View style={styles.micArea}>
          {micMessage && <ThemedText style={{ color: theme.danger }}>{micMessage}</ThemedText>}
          <Pressable
            onPress={() => (isListening ? listening.current?.stop() : listen())}
            accessibilityRole="button"
            accessibilityLabel={isListening ? t('talk.stop') : t('talk.speak')}
            style={({ pressed }) => pressed && styles.pressed}>
            <Animated.View
              style={[
                styles.mic,
                {
                  backgroundColor: isListening ? theme.danger : theme.tint,
                  transform: [
                    {
                      scale: pulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.12],
                      }),
                    },
                  ],
                },
              ]}>
              <ThemedText style={styles.micIcon}>🎙️</ThemedText>
            </Animated.View>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary">
            {isListening ? t('talk.listening') : t('talk.speak')}
          </ThemedText>
          <Pressable onPress={() => setTyping(true)} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              ⌨️ {t('talk.typeInstead')}
            </ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  exercise: { gap: Spacing.three },
  task: {
    gap: Spacing.half,
    padding: Spacing.three,
    borderRadius: Radius.control,
    borderLeftWidth: 4,
  },
  taskText: { fontSize: 17, lineHeight: 25, fontWeight: 600 },
  instruction: { textTransform: 'uppercase', letterSpacing: 0.5 },
  prompt: { fontSize: 22, lineHeight: 32, fontWeight: 600 },
  gap: { textDecorationLine: 'underline', fontWeight: 700 },
  given: { padding: Spacing.three, borderRadius: Radius.card, borderWidth: 2 },
  givenText: { fontSize: 20, lineHeight: 28, fontWeight: 600 },
  bubbleRow: { flexDirection: 'row' },
  mine: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '85%',
    padding: Spacing.three,
    borderRadius: Radius.card,
    gap: Spacing.one,
  },
  line: { fontSize: 20, lineHeight: 28, fontWeight: 600 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  micArea: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  mic: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micIcon: { fontSize: 38, lineHeight: 48 },
  pressed: { opacity: 0.7 },
});
