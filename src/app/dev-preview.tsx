import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppearancePicker } from '@/components/appearance-picker';
import { Button } from '@/components/button';
import { DesignPanel } from '@/components/design-panel';
import { ProgressBar } from '@/components/progress-bar';
import { FeedbackBar } from '@/components/session/feedback-bar';
import { usePop } from '@/components/session/motion';
import { OptionCard } from '@/components/session/option-card';
import { PracticeSession } from '@/components/session/practice-session';
import { ResultSummary } from '@/components/session/result-summary';
import { SessionLayout } from '@/components/session/session-layout';
import { IconTile } from '@/components/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buildLessonRun, teachUnits, type RunMode } from '@/lib/lesson-run';
import { SAMPLE_LESSON } from '@/lib/sample-lesson';

/**
 * Design preview, only in development (`npx expo start`, then open
 * /dev-preview). It shows the session parts with sample data and needs no
 * sign-in, so design changes can be checked quickly. The published website
 * sends this address to the start page. "Sample lesson" runs a whole
 * lesson with made-up content; nothing is recorded.
 */
export default function DevPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Preview />;
}

/** The sample lesson, as the lesson screen runs it (see lessons/[lessonId].tsx). */
function SampleLesson({ mode, onClose }: { mode: RunMode; onClose: () => void }) {
  const [pages] = useState(() => buildLessonRun(SAMPLE_LESSON, mode));
  const [taught] = useState(() => teachUnits(SAMPLE_LESSON));
  return (
    <PracticeSession
      pages={pages}
      lessonOf={() => undefined}
      lang="en"
      targetLang={SAMPLE_LESSON.targetLang}
      teachFor={(itemId) => taught.get(itemId)}
      resultTitle="Lesson complete!"
      resultText="The new words are now in your reviews."
      onFinished={() => {}}
      resultFooter={<Button title="Back to the preview" tone="success" onPress={onClose} />}
      onClose={onClose}
    />
  );
}

function Preview() {
  const [sample, setSample] = useState<RunMode | null>(null);
  const [correct, setCorrect] = useState(true);
  const [sound, setSound] = useState(true);
  const { scale } = usePop();
  const theme = useTheme();
  const noop = () => {};

  if (sample) return <SampleLesson mode={sample} onClose={() => setSample(null)} />;

  return (
    <SessionLayout
      progress={0.4}
      sound={sound}
      onToggleSound={() => setSound((s) => !s)}
      onClose={noop}
      footer={
        <FeedbackBar
          correct={correct}
          title={correct ? 'Correct!' : 'Not quite'}
          answer={correct ? undefined : '사과'}
          explanation="사과 means apple."
          buttonTitle="Continue"
          onContinue={() => setCorrect((c) => !c)}
        />
      }>
      <Button title="Sample lesson" onPress={() => setSample('full')} />
      <Button title="Sample: practise again" variant="secondary" onPress={() => setSample('practice')} />
      <AppearancePicker />
      <DesignPanel />
      <ThemedText type="subtitle">What does 사과 mean?</ThemedText>
      <OptionCard label="Apple (idle)" marker="A" state="idle" onPress={noop} />
      <OptionCard label="Pear (selected)" marker="B" state="selected" onPress={noop} />
      <OptionCard label="Apple (correct)" marker="C" state="correct" onPress={noop} />
      <OptionCard label="Grape (wrong)" marker="D" state="wrong" onPress={noop} />
      <OptionCard label="Melon (done)" marker="E" state="done" onPress={noop} />
      <View style={styles.tiles}>
        {['저는', '사과를', '먹어요'].map((w) => (
          <OptionCard key={w} label={w} state={w === '저는' ? 'selected' : 'idle'} compact onPress={noop} />
        ))}
      </View>

      <ThemedText type="subtitle">Home parts</ThemedText>
      <View style={[styles.hero, { backgroundColor: theme.hero }]}>
        <ThemedText style={[styles.heroTitle, { color: theme.onHero }]}>Korean A1</ThemedText>
        <ThemedText type="small" style={{ color: theme.onHero }}>
          Next: Lesson 4 · Food and drinks
        </ThemedText>
        <View style={[styles.heroButton, { backgroundColor: theme.tintSoft }]}>
          <ThemedText style={[styles.heroButtonText, { color: theme.tint }]}>Start lesson</ThemedText>
        </View>
      </View>
      {[
        { icon: '🃏', title: 'Flashcards', sub: '23 due today', bg: 'flashcardsSoft' as const },
        { icon: '📖', title: 'Korean A1', sub: 'Lesson 4 of 12', bg: 'tintSoft' as const },
        { icon: '✅', title: 'Daily goal', sub: '40 of 50 points', bg: 'successSoft' as const },
      ].map((row) => (
        <ThemedView key={row.title} type="backgroundElement" style={styles.row}>
          <IconTile label={row.icon} background={row.bg} />
          <View style={styles.rowText}>
            <ThemedText style={styles.rowTitle}>{row.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {row.sub}
            </ThemedText>
          </View>
        </ThemedView>
      ))}
      <ThemedText>Body text, and a link:</ThemedText>
      <ThemedText type="linkPrimary">Forgot password?</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Small secondary text for hints and labels.
      </ThemedText>
      <ProgressBar value={0.6} />
      <Button title="Primary" onPress={noop} />
      <Button title="Secondary" variant="secondary" onPress={noop} />
      <Button title="Flashcards" tone="flashcards" onPress={noop} />
      <ResultSummary
        perfect
        title="Lesson done!"
        text="You learned 8 new words."
        stats={[
          { value: '8', label: 'words' },
          { value: '92%', label: 'right' },
          { value: '+40', label: 'points' },
        ]}
        scale={scale}
      />
      <View style={{ height: Spacing.five }} />
    </SessionLayout>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  hero: { borderRadius: Radius.sheet, padding: Spacing.four, gap: Spacing.one },
  heroTitle: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
  heroButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.control,
  },
  heroButtonText: { fontWeight: 600 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  rowText: { flex: 1 },
  rowTitle: { fontWeight: 500 },
});
