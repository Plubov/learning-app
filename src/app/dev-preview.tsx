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
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ChallengeRow } from '@/components/challenge-list';
import { CardChip, CardProgress, CardText, ColorCard, PlayButton } from '@/components/color-card';
import { CourseCarousel } from '@/components/course-carousel';
import { DailyTile } from '@/components/daily-tile';
import { IconTile } from '@/components/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Challenge } from '@/lib/challenges';
import { buildLessonRun, teachUnits, type RunMode } from '@/lib/lesson-run';
import type { HomeCourse } from '@/lib/courses';
import { sampleGlosses, SAMPLE_LESSON } from '@/lib/sample-lesson';
import { sessionSentences } from '@/lib/glosses';
import { toIsoDate } from '@/lib/streak';
import { lastDays } from '@/lib/trend';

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
  const [glosses] = useState(() => sampleGlosses(sessionSentences(pages)));
  return (
    <PracticeSession
      pages={pages}
      lessonOf={() => undefined}
      lang="en"
      targetLang={SAMPLE_LESSON.targetLang}
      glossSample={glosses}
      teachFor={(itemId) => taught.get(itemId)}
      resultTitle="Lesson complete!"
      resultText="The new words are now in your reviews."
      onFinished={() => {}}
      resultFooter={<Button title="Back to the preview" tone="success" onPress={onClose} />}
      onClose={onClose}
    />
  );
}

const SAMPLE_CHALLENGES: Challenge[] = [
  { key: 'day_cards', period: 'day', target: 20, rubies: 5, periodStart: '', progress: 20, claimed: false },
  {
    key: 'week_rubies',
    period: 'week',
    target: 500,
    rubies: 30,
    periodStart: '',
    progress: 320,
    claimed: false,
  },
  { key: 'day_focus', period: 'day', target: 25, rubies: 10, periodStart: '', progress: 25, claimed: true },
];

const ICONS: AppIconName[] = [
  'ruby',
  'streak',
  'cards',
  'lesson',
  'daily',
  'goal',
  'challenge',
  'focus',
  'stats',
  'shop',
  'review',
  'star',
  'starOutline',
  'check',
  'pause',
  'wave',
];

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

      <ThemedText type="subtitle">Icons</ThemedText>
      <View style={styles.icons}>
        {ICONS.map((name) => (
          <View key={name} style={styles.icon}>
            <AppIcon name={name} size={44} />
            <ThemedText type="small" themeColor="textSecondary">
              {name}
            </ThemedText>
          </View>
        ))}
      </View>

      <ThemedText type="subtitle">Challenges</ThemedText>
      {SAMPLE_CHALLENGES.map((c) => (
        <ChallengeRow key={c.key} challenge={c} busy={false} onCollect={noop} />
      ))}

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
        { icon: 'cards' as const, title: 'Flashcards', sub: '23 due today', bg: 'flashcardsSoft' as const },
        { icon: 'lesson' as const, title: 'Korean A1', sub: 'Lesson 4 of 12', bg: 'tintSoft' as const },
        { icon: 'goal' as const, title: 'Daily goal', sub: '40 of 50 rubies', bg: 'successSoft' as const },
      ].map((row) => (
        <ThemedView key={row.title} type="backgroundElement" style={styles.row}>
          <IconTile icon={row.icon} background={row.bg} />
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
      <ThemedText type="smallBold">Courses (swipe or tap the dots)</ThemedText>
      <CourseCarousel courses={SAMPLE_COURSES} />
      <ThemedText type="smallBold">Daily session (Home)</ThemedText>
      <DailyTile
        plan={{
          cards: 15,
          limit: 15,
          minutes: 13,
          part: {
            kind: 'lesson',
            courseId: 'a1',
            courseTitle: 'Korean for everyday life',
            lessonId: 'l4',
            position: 4,
            title: 'Ordering food',
          },
        }}
      />
      <DailyTile plan={null} />
      <ThemedText type="smallBold">Course and project cards (Courses and Focus tabs)</ThemedText>
      {SAMPLE_CARDS.map((card) => (
        <ColorCard
          key={card.id}
          id={card.id}
          onPress={noop}
          onLongPress={noop}
          action={<PlayButton label="Start" onPress={noop} />}>
          <CardText numberOfLines={2}>{card.title}</CardText>
          <View style={styles.tiles}>
            <CardChip label={card.chip} />
          </View>
          <CardProgress value={card.progress} />
          <CardText kind="soft">{card.status}</CardText>
        </ColorCard>
      ))}
      <ThemedText type="smallBold">7-day trend (tap to unfold)</ThemedText>
      <ThemedView type="backgroundElement" style={styles.hero}>
        <UnfoldCard
          hint="Shows the last 7 days"
          header={
            <>
              <ThemedText type="small" themeColor="textSecondary">
                ⏱️ Focus time, last 7 days
              </ThemedText>
              <ThemedText style={styles.heroTitle}>4 h 05 min</ThemedText>
            </>
          }>
          <TrendChart values={[30, 55, 0, 80, 45, 20, 15]} days={WEEK} goal={50} format={(n) => `${n} min`} />
        </UnfoldCard>
      </ThemedView>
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

const WEEK = lastDays(toIsoDate(new Date()));

const sampleLesson = (id: string, position: number, title: string) => ({
  id,
  position,
  title,
  prepared_at: null,
  learned_at: null,
  completed_at: null,
  step: 'start' as const,
});

/** Made-up courses for the carousel (ids picked for different colours). */
const SAMPLE_COURSES: HomeCourse[] = [
  {
    id: 'a1',
    title: 'Korean for everyday life',
    planned: true,
    priority: true,
    done: 3,
    total: 12,
    lastActivity: 0,
    review: null,
    next: sampleLesson('l4', 4, 'Ordering food'),
  },
  {
    id: 'b2',
    title: 'Physics: motion and forces',
    planned: true,
    priority: false,
    done: 1,
    total: 8,
    lastActivity: 0,
    review: null,
    next: sampleLesson('p2', 2, 'Newton’s laws'),
  },
  {
    id: 'c3',
    title: 'Japanese basics',
    planned: true,
    priority: false,
    done: 3,
    total: 10,
    lastActivity: 0,
    review: { afterId: 'j3', afterPosition: 3, lessonIds: [], done: false, ready: true },
    next: sampleLesson('j4', 4, 'Numbers'),
  },
  {
    id: 'd5',
    title: 'Art history',
    planned: false,
    priority: false,
    done: 0,
    total: 0,
    lastActivity: 0,
    review: null,
    next: null,
  },
];

/** Ids picked so the four cards get different colours and doodles. */
const SAMPLE_CARDS = [
  {
    id: 'a1',
    title: 'Korean for everyday life',
    chip: '3 / 12 lessons',
    progress: 0.25,
    status: 'Next: Lesson 4 · Ordering food',
  },
  {
    id: 'b2',
    title: 'Physics: motion and forces',
    chip: '1 / 8 lessons',
    progress: 0.12,
    status: 'Next: Lesson 2 · Newton',
  },
  { id: 'c3', title: 'Thesis', chip: '💼 Project', progress: 0.6, status: 'Today 30 min of 50 min' },
  { id: 'd5', title: 'Reading', chip: '💼 Project', progress: 1, status: 'This week 3 h' },
];

const styles = StyleSheet.create({
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  icon: { width: 64, alignItems: 'center', gap: Spacing.one },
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
