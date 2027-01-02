import { Redirect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { AppearancePicker } from '@/components/appearance-picker';
import { TabBarView, TABS } from '@/components/floating-tab-bar';
import { TabView } from 'react-native-tab-view';
import { Button } from '@/components/button';
import { DesignPanel } from '@/components/design-panel';
import { ActivityList } from '@/components/activity-list';
import { CoursePath } from '@/components/course-path';
import { TimeBanner } from '@/components/time-banner';
import { ModelTierPicker } from '@/components/model-tier-picker';
import { ProjectRoadmap } from '@/components/project-roadmap';
import { ContinueChoices } from '@/components/continue-choices';
import { CostOverview } from '@/components/cost-overview';
import { FocusOverview } from '@/components/focus-overview';
import { GoalStepper } from '@/components/goal-stepper';
import { LongSessionResult } from '@/components/session/long-session-result';
import { SessionBreak } from '@/components/session/session-break';
import { TimeGoalView } from '@/components/time-goal-card';
import { Screen } from '@/components/screen';
import { ProgressBar } from '@/components/progress-bar';
import { FeedbackBar } from '@/components/session/feedback-bar';
import { usePop } from '@/components/session/motion';
import { OptionCard } from '@/components/session/option-card';
import { CourseStepBar } from '@/components/session/course-step';
import { GoalTransition } from '@/components/session/goal-transition';
import { GoalCelebration } from '@/components/goal-celebration';
import { SkillRadar } from '@/components/skill-radar';
import { StreakIcon } from '@/components/streak-icon';
import { PracticeSession } from '@/components/session/practice-session';
import { ResultSummary } from '@/components/session/result-summary';
import { SessionLayout } from '@/components/session/session-layout';
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ChallengeRow } from '@/components/challenge-list';
import { CardChip, CardProgress, CardText, ColorCard, PlayButton } from '@/components/color-card';
import { CourseCarousel } from '@/components/course-carousel';
import { StreakRisk } from '@/components/streak-risk';
import { AchievementGrid, AchievementOverlay } from '@/components/achievements';
import { celebrate, type Achievement } from '@/lib/achievements';
import { SwipeLock } from '@/components/swipe-lock';
import { BuildExercise } from '@/components/session/build-exercise';
import { ComboChip, PointsBadge, type Lucky } from '@/components/session/rewards';
import { DailyTile } from '@/components/daily-tile';
import { IconTile } from '@/components/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusTimer } from '@/hooks/use-focus-timer';
import { useTheme } from '@/hooks/use-theme';
import type { Challenge } from '@/lib/challenges';
import { buildLessonRun, teachUnits, type RunMode } from '@/lib/lesson-run';
import type { CourseLesson, HomeCourse } from '@/lib/courses';
import { sampleGlosses, SAMPLE_LESSON } from '@/lib/sample-lesson';
import { sessionSentences } from '@/lib/glosses';
import { toIsoDate } from '@/lib/streak';
import { formatClock, type TimeGoal } from '@/lib/focus';
import type { FocusProject } from '@/lib/focus-data';
import type { RoundKind } from '@/lib/long-session';
import { lastDays } from '@/lib/trend';
import { activitiesIn, currentStage, type Activity } from '@/lib/roadmap';
import { reviewStops } from '@/lib/review-stops';
import type { ProjectPlan } from '@/lib/roadmap-data';

/**
 * Design preview, only in development (`npx expo start`, then open
 * /dev-preview). It shows the session parts with sample data and needs no
 * sign-in, so design changes can be checked quickly. The published website
 * sends this address to the start page. "Sample lesson" runs a whole
 * lesson with made-up content; nothing is recorded.
 */
export default function DevPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  // The preview is outside the signed-in layout: it shows the celebrations itself.
  return (
    <View style={{ flex: 1 }}>
      <Preview />
      <AchievementOverlay />
    </View>
  );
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

/** A project with a goal and roadmap, kept in memory: ticking and adding work, nothing is saved. */
const SAMPLE_PROJECT: ProjectPlan = {
  id: 'sample-project',
  title: 'Thesis',
  goal: 'Hand in the master thesis with a good grade',
  why: 'So I can start the job in spring.',
  targetDate: '2027-06-30',
  milestones: [
    {
      id: 'm1',
      position: 0,
      title: 'Topic and outline',
      dueDate: '2027-01-15',
      reachedAt: '2026-12-01T10:00:00Z',
    },
    { id: 'm2', position: 1, title: 'Literature review', dueDate: '2027-02-28', reachedAt: null },
    { id: 'm3', position: 2, title: 'Experiments', dueDate: null, reachedAt: null },
    { id: 'm4', position: 3, title: 'Write and hand in', dueDate: '2027-06-30', reachedAt: null },
  ],
  activities: [
    {
      id: 'a1',
      milestoneId: 'm2',
      stage: null,
      position: 0,
      title: 'Collect 20 key papers',
      estimateMinutes: 120,
      doneAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'a2',
      milestoneId: 'm2',
      stage: null,
      position: 1,
      title: 'Summarise the five most cited ones',
      estimateMinutes: 240,
      doneAt: null,
    },
    {
      id: 'a3',
      milestoneId: 'm2',
      stage: null,
      position: 2,
      title: 'Write the related-work chapter',
      estimateMinutes: 480,
      doneAt: null,
    },
    {
      id: 'a4',
      milestoneId: 'm1',
      stage: null,
      position: 0,
      title: 'Agree on the topic',
      estimateMinutes: null,
      doneAt: '2026-11-20T10:00:00Z',
    },
  ],
  spentMs: new Map([['a2', 95 * 60_000]]),
  milestoneSpentMs: new Map([['m3', 50 * 60_000]]),
};

/** A course path with the learner's own activities under the current stage. */
const SAMPLE_STAGES = [
  { title: 'Hangul', outcome: 'Read every letter.' },
  { title: 'First words', outcome: 'Greet and introduce yourself.' },
];
const SAMPLE_LESSONS: CourseLesson[] = [1, 2, 3, 4, 5].map((n) => ({
  id: `l${n}`,
  position: n,
  week: 1,
  stage: n <= 3 ? 0 : 1,
  title: ['Vowels', 'Consonants', 'Syllables', 'Hello', 'My name is'][n - 1],
  summary: '',
  started: n <= 4,
  learned: n <= 3,
  completed: n <= 3,
  reviewed: n <= 3,
  proficiency: n <= 3 ? 0.8 : 0,
}));

function SampleCourse({ onClose }: { onClose: () => void }) {
  const [own, setOwn] = useState<Activity[]>([
    {
      id: 'c1',
      milestoneId: null,
      stage: 1,
      position: 0,
      title: 'Watch one episode with Korean subtitles',
      estimateMinutes: 60,
      doneAt: null,
    },
    {
      id: 'c2',
      milestoneId: null,
      stage: 0,
      position: 0,
      title: 'Write my name in Hangul',
      estimateMinutes: 15,
      doneAt: '2026-12-01T10:00:00Z',
    },
  ]);
  const stageNow = currentStage(SAMPLE_STAGES.length, SAMPLE_LESSONS);
  const reviews = reviewStops(SAMPLE_LESSONS);
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <TimeBanner time={{ timerMs: 3 * 3_600_000, lessonMs: 95 * 60_000, reviewMs: 42 * 60_000 }} course />
      <CoursePath
        stages={SAMPLE_STAGES}
        lessons={SAMPLE_LESSONS}
        nextId="l4"
        reviews={reviews}
        dueReviewId={null}
        onOpen={() => {}}
        onReview={() => {}}
        stageExtra={(stageIndex) => {
          const inStage = activitiesIn(own, { stage: stageIndex });
          if (stageIndex !== stageNow && inStage.length === 0) return null;
          return (
            <View style={{ gap: Spacing.two, marginTop: Spacing.three, marginBottom: Spacing.two }}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                Your own activities
              </ThemedText>
              <ActivityList
                activities={inStage}
                spentMs={new Map([['c1', 40 * 60_000]])}
                onToggle={async () => {}}
                onOpen={() => {}}
                onStart={() => {}}
                onAdd={
                  stageIndex === stageNow
                    ? async (title) =>
                        setOwn((list) => [
                          ...list,
                          {
                            id: `c${list.length + 10}`,
                            milestoneId: null,
                            stage: stageIndex,
                            position: 9,
                            title,
                            estimateMinutes: null,
                            doneAt: null,
                          },
                        ])
                    : undefined
                }
              />
            </View>
          );
        }}
      />
    </Screen>
  );
}

/** Courses and projects as the Focus tab shows them. */
const SAMPLE_FOCUS: FocusProject[] = [
  {
    id: 'sample-korean',
    title: 'Korean for everyday life',
    kind: 'guided',
    planned: true,
    goal: { per: 'day', minutes: 45 },
    todayMs: 20 * 60_000,
    weekMs: 150 * 60_000,
  },
  {
    id: 'sample-thesis-2',
    title: 'Thesis',
    kind: 'project',
    planned: false,
    goal: { per: 'week', minutes: 600 },
    todayMs: 0,
    weekMs: 610 * 60_000,
  },
  {
    id: 'sample-physics-1',
    title: 'Physics: mechanics',
    kind: 'study',
    planned: true,
    goal: null,
    todayMs: 0,
    weekMs: 0,
  },
];

/** The new Focus area: the tab, the choice after Continue, the goal card and control. */
function SampleFocus({ onClose }: { onClose: () => void }) {
  const [goal, setGoal] = useState<TimeGoal | null>({ per: 'day', minutes: 45 });
  const noop = () => {};
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <FocusOverview
        projects={SAMPLE_FOCUS}
        week={{ days: lastDays(toIsoDate(new Date())), ms: [30, 0, 45, 60, 20, 90, 20].map((n) => n * 60_000) }}
      />
      <ThemedText type="subtitle">After Continue</ThemedText>
      <ContinueChoices project={SAMPLE_FOCUS[0]} onExercises={noop} onAlone={noop} />
      <ThemedText type="subtitle">On the course page</ThemedText>
      <TimeGoalView project={SAMPLE_FOCUS[0]} />
      <TimeGoalView project={SAMPLE_FOCUS[2]} />
      <ThemedText type="subtitle">In the settings</ThemedText>
      <GoalStepper goal={goal} onChange={setGoal} />
    </Screen>
  );
}

/** The pages between the rounds of a long session, and its end. */
function SampleLongSession({ onClose }: { onClose: () => void }) {
  const [done, setDone] = useState<RoundKind[]>([]);
  const order: RoundKind[] = ['cards', 'lesson', 'weak', 'talk', 'test'];
  if (done.includes('test')) {
    return (
      <LongSessionResult
        project={SAMPLE_FOCUS[0]}
        sessionMs={47 * 60_000}
        done={done}
        saveError={null}
        onClose={onClose}
      />
    );
  }
  const kind = order[done.length];
  return (
    <SessionBreak
      minutes={45}
      elapsedMs={done.length * 10 * 60_000}
      done={done}
      next={{ kind, title: kind === 'lesson' ? 'Ordering coffee' : null }}
      error={null}
      onStart={() => setDone([...done, kind])}
      onRetry={() => {}}
      onEnd={() => setDone([...done, 'test'])}
      onClose={onClose}
    />
  );
}

/** The AI cost overview with made-up calls. */
function SampleCosts({ onClose }: { onClose: () => void }) {
  const row = (model: string, task: string, calls: number, cost: number, failed = 0, unpriced = 0) => ({
    model,
    task,
    calls,
    failed,
    cost,
    unpriced,
    lastError: failed > 0 ? 'invalid: units[2].exercises is missing' : null,
    lastErrorAt: failed > 0 ? '2027-01-01T10:00:00Z' : null,
  });
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <CostOverview
        rows={[
          row('standard-plan-model', 'plan_course', 13, 2.87),
          row('standard-light-model', 'prepare_lesson', 20, 0.07),
          row('standard-light-model', 'gloss_sentences', 42, 0.03),
          row('cheap-model', 'preload_lesson', 12, 0.013, 5),
          row('free-model', 'chat', 3, 0, 1, 3),
        ]}
      />
    </Screen>
  );
}

/**
 * The focus timer's counting with a made-up project: saving fails (no
 * sign-in), but leaving the tab and the "Were you working?" question can be
 * tried here.
 */
function SampleTimer({ onClose }: { onClose: () => void }) {
  const timer = useFocusTimer('sample-timer', true);
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <ThemedText type="subtitle" testID="sample-clock">
        {formatClock(timer.sessionMs)}
      </ThemedText>
      <ThemedText>{timer.counting ? 'counting' : 'not counting'}</ThemedText>
      {timer.awayMs !== null && (
        <>
          <ThemedText>Away {formatClock(timer.awayMs)}. Were you working?</ThemedText>
          <Button title="Yes, count it" onPress={() => timer.answer(true)} />
          <Button title="No, remove it" variant="secondary" onPress={() => timer.answer(false)} />
        </>
      )}
    </Screen>
  );
}

function SampleProject({ onClose }: { onClose: () => void }) {
  const [plan, setPlan] = useState(SAMPLE_PROJECT);
  const noop = () => {};
  const addActivity = async (milestoneId: string, title: string) =>
    setPlan((p) => ({
      ...p,
      activities: [
        ...p.activities,
        {
          id: `a${p.activities.length + 10}`,
          milestoneId,
          stage: null,
          position: 99,
          title,
          estimateMinutes: null,
          doneAt: null,
        } satisfies Activity,
      ],
    }));
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <ProjectRoadmap
        plan={plan}
        banner={<TimeBanner time={{ timerMs: 12.5 * 3_600_000, lessonMs: 0, reviewMs: 0 }} course={false} />}
        actions={{
          toggleActivity: async () => {},
          addActivity: (milestone, title) => addActivity(milestone.id, title),
          markReached: async (milestone) =>
            setPlan((p) => ({
              ...p,
              milestones: p.milestones.map((m) =>
                m.id === milestone.id ? { ...m, reachedAt: new Date().toISOString() } : m,
              ),
            })),
          addMilestone: async (title) =>
            setPlan((p) => ({
              ...p,
              milestones: [
                ...p.milestones,
                { id: `m${p.milestones.length + 10}`, position: 99, title, dueDate: null, reachedAt: null },
              ],
            })),
          openActivity: noop,
          startActivity: noop,
          startMilestone: noop,
          openMilestone: noop,
          editGoal: noop,
          workNow: noop,
          // Pretends to ask the AI: a short wait, then fixed suggestions.
          suggestMilestones: async () => {
            await new Promise((resolve) => setTimeout(resolve, 800));
            return [
              'Literature review finished',
              'Experiments run and analysed',
              'First full draft written',
              'Thesis handed in',
            ].map((title) => ({ title, estimateMinutes: null }));
          },
          addMilestones: async (kept) =>
            setPlan((p) => ({
              ...p,
              milestones: [
                ...p.milestones,
                ...kept.map((s, i) => ({
                  id: `m${p.milestones.length + 10 + i}`,
                  position: 100 + i,
                  title: s.title,
                  dueDate: null,
                  reachedAt: null,
                })),
              ],
            })),
          suggestActivities: async () => {
            await new Promise((resolve) => setTimeout(resolve, 800));
            return [
              { title: 'List the 10 most cited papers on the topic', estimateMinutes: 60 },
              { title: 'Write a one-page summary of the main methods', estimateMinutes: 120 },
              { title: 'Ask the supervisor which papers are missing', estimateMinutes: 15 },
            ];
          },
          addActivities: async (milestone, kept) => {
            for (const s of kept) await addActivity(milestone.id, s.title);
          },
        }}
      />
    </Screen>
  );
}

/**
 * Four pages to swipe, with the app's bottom bar following them. The
 * courses page has the course carousel, which scrolls on its own (as in
 * the real tabs).
 */
function SampleTabs({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(1);
  const [held, setHeld] = useState(false);
  const lock = useMemo(() => ({ hold: () => setHeld(true) }), []);
  const release = () => setHeld(false);
  const routes = TABS.map((tab) => ({ key: tab.name, title: tab.name }));
  return (
    <SwipeLock.Provider value={lock}>
      <View style={{ flex: 1 }} onTouchEnd={release} onTouchCancel={release}>
        <TabView
          swipeEnabled={!held}
          navigationState={{ index, routes }}
          onIndexChange={setIndex}
          renderScene={({ route }) => (
            <Screen>
              <ThemedText type="subtitle">{route.title}</ThemedText>
              <ThemedText themeColor="textSecondary">Swipe left or right.</ThemedText>
              {route.key === 'courses' && <CourseCarousel courses={SAMPLE_COURSES} />}
              <Button title="Back to the preview" variant="secondary" onPress={onClose} />
            </Screen>
          )}
          renderTabBar={({ position }) => (
            <TabBarView
              position={position}
              current={TABS[index].name}
              onOpen={(tab) => setIndex(TABS.findIndex((item) => item.name === tab.name))}
            />
          )}
          tabBarPosition="bottom"
        />
      </View>
    </SwipeLock.Provider>
  );
}

/**
 * A sentence to build from word tiles, three of them already placed, to try
 * dragging (the words beside the drop place move apart).
 */
function SampleTiles({ onClose }: { onClose: () => void }) {
  const [given, setGiven] = useState<string | null>(null);
  return (
    <Screen>
      <BuildExercise
        prompt="I drink coffee in the morning."
        tiles={['저는', '아침에', '커피를', '마셔요', '물을', '저녁에']}
        answer="저는 아침에 커피를 마셔요"
        alternatives={[]}
        given={given}
        onAnswer={(value) => setGiven(value)}
      />
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
    </Screen>
  );
}

/** The rewards of a session: answer "right" and "wrong" to see the combo and the points. */
function SampleRewards({ onClose }: { onClose: () => void }) {
  const [streak, setStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [lucky, setLucky] = useState<Lucky | null>(null);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four }}>
        <ComboChip streak={streak} />
        <View style={{ marginLeft: 'auto' }}>
          <PointsBadge points={points} lucky={lucky} />
        </View>
      </View>
      <Button
        title="Right"
        tone="success"
        onPress={() => {
          setStreak((n) => n + 1);
          setPoints((n) => n + 10);
        }}
      />
      <Button
        title="Right and lucky (×2)"
        tone="success"
        variant="secondary"
        onPress={() => {
          setStreak((n) => n + 1);
          setPoints((n) => n + 20);
          setLucky((last) => ({ id: (last?.id ?? 0) + 1, amount: 10 }));
        }}
      />
      <Button title="Wrong" tone="danger" variant="secondary" onPress={() => setStreak(0)} />
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
    </Screen>
  );
}

/** The AI models screen with sample models (the real list comes from the server). */

function SampleModels({ onClose }: { onClose: () => void }) {
  const option = (id: string, name: string, input: number, output: number, calls = 0, avgCost: number | null = null) => ({
    id,
    name,
    inputPerM: input,
    outputPerM: output,
    calls,
    failed: 0,
    avgCost,
  });
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 300));
  return (
    <Screen>
      <Button title="Back to the preview" variant="secondary" onPress={onClose} />
      <ModelTierPicker
        tier="light"
        choose={wait}
        models={{
          standard: option('claude-haiku-5-5', 'claude-haiku-5-5', 0.1, 0.5, 62, 0.0016),
          chosen: 'deepseek/deepseek-v4.1-flash',
          models: [
            option('google/gemini-3.5-flash-lite', 'Google: Gemini 3.5 Flash Lite', 0.3, 2.5),
            option('mistralai/mistral-small-2603', 'Mistral: Mistral Small 4', 0.15, 0.6),
            option('deepseek/deepseek-v4.1-flash', 'DeepSeek: DeepSeek V4.1 Flash', 0.05, 0.48, 12, 0.0011),
            option('z-ai/glm-5.3-flash', 'Z.ai: GLM 5.3 Flash', 0.042, 0.184),
          ],
        }}
      />
      <ModelTierPicker
        tier="plan"
        choose={wait}
        models={{
          standard: option('claude-opus-5-5', 'claude-opus-5-5', 4, 20, 13, 0.22),
          chosen: null,
          models: [],
        }}
      />
    </Screen>
  );
}

function Preview() {
  const [sample, setSample] = useState<RunMode | null>(null);
  const [correct, setCorrect] = useState(true);
  const [sound, setSound] = useState(true);
  const { scale } = usePop();
  const theme = useTheme();
  const noop = () => {};

  const [project, setProject] = useState(false);
  const [course, setCourse] = useState(false);
  const [sampleTimer, setSampleTimer] = useState(false);
  const [sampleFocus, setSampleFocus] = useState(false);
  const [sampleLong, setSampleLong] = useState(false);
  const [sampleCosts, setSampleCosts] = useState(false);
  const [sampleModels, setSampleModels] = useState(false);
  const [sampleGoal, setSampleGoal] = useState(false);
  const [sampleRuby, setSampleRuby] = useState(0); // a new number plays the ruby reward again
  const [rubyShown, setRubyShown] = useState(false);
  const endRuby = useCallback(() => setRubyShown(false), []);
  const [sampleTabs, setSampleTabs] = useState(false);
  const [sampleTiles, setSampleTiles] = useState(false);
  const [sampleRewards, setSampleRewards] = useState(false);

  if (sample) return <SampleLesson mode={sample} onClose={() => setSample(null)} />;
  if (project) return <SampleProject onClose={() => setProject(false)} />;
  if (course) return <SampleCourse onClose={() => setCourse(false)} />;
  if (sampleTimer) return <SampleTimer onClose={() => setSampleTimer(false)} />;
  if (sampleFocus) return <SampleFocus onClose={() => setSampleFocus(false)} />;
  if (sampleLong) return <SampleLongSession onClose={() => setSampleLong(false)} />;
  if (sampleCosts) return <SampleCosts onClose={() => setSampleCosts(false)} />;
  if (sampleModels) return <SampleModels onClose={() => setSampleModels(false)} />;
  if (sampleGoal) return <GoalTransition onDone={() => setSampleGoal(false)} />;
  if (sampleTabs) return <SampleTabs onClose={() => setSampleTabs(false)} />;
  if (sampleTiles) return <SampleTiles onClose={() => setSampleTiles(false)} />;
  if (sampleRewards) return <SampleRewards onClose={() => setSampleRewards(false)} />;
  // Saving needs a signed-in user; here it shows the error instead.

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
      <Button title="Sample project" variant="secondary" onPress={() => setProject(true)} />
      <Button title="Sample course path" variant="secondary" onPress={() => setCourse(true)} />
      <Button title="Sample timer" variant="secondary" onPress={() => setSampleTimer(true)} />
      <Button title="Sample focus" variant="secondary" onPress={() => setSampleFocus(true)} />
      <Button title="Sample long session" variant="secondary" onPress={() => setSampleLong(true)} />
      <Button title="Sample AI costs" variant="secondary" onPress={() => setSampleCosts(true)} />
      <Button title="Sample AI models" variant="secondary" onPress={() => setSampleModels(true)} />
      <Button title="Sample daily goal page" variant="secondary" onPress={() => setSampleGoal(true)} />
      <Button title="Sample ruby reward" variant="secondary" onPress={() => {
          setSampleRuby((n) => n + 1);
          setRubyShown(true);
        }}
      />
      {/* Like a collected challenge (challenge-list.tsx): in a modal above everything. */}
      <Modal visible={rubyShown} transparent animationType="none" onRequestClose={endRuby}>
        {rubyShown && (
          <GoalCelebration streak={null} icon="ruby" title="+40 rubies" detail="Daily goal on 5 days" onDone={endRuby} />
        )}
      </Modal>
      <CourseStepBar key={`step-${sampleRuby}`} step={{ before: 33, after: 37 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <StreakIcon look="open" size={48} />
        <StreakIcon look="lit" size={48} />
        <StreakIcon look="ice" size={48} />
      </View>
      <Button title="Sample tabs (swipe)" variant="secondary" onPress={() => setSampleTabs(true)} />
      <Button title="Sample word tiles" variant="secondary" onPress={() => setSampleTiles(true)} />
      <Button title="Sample rewards (combo, points)" variant="secondary" onPress={() => setSampleRewards(true)} />
      <Button
        title="Sample achievement"
        variant="secondary"
        onPress={() =>
          celebrate([
            { key: 'words_100', kind: 'words', target: 100, rubies: 50 },
            { key: 'streak_7', kind: 'streak', target: 7, rubies: 25 },
          ])
        }
      />
      <AchievementGrid achievements={SAMPLE_ACHIEVEMENTS} />
      <StreakRisk streak={12} pointsLeft={40} freezes={1} />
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
      <ThemedText type="smallBold">Areas of a course</ThemedText>
      <SkillRadar
        values={[
          { id: '1', name: 'Alltagswortschatz', score: 0.72, items: 40 },
          { id: '2', name: 'Partikeln', score: 0.45, items: 8 },
          { id: '3', name: 'Vergangenheit', score: 0.2, items: 5 },
          { id: '4', name: 'Fragen stellen', score: 0.6, items: 9 },
          { id: '5', name: 'Höflichkeit', score: 0.85, items: 11 },
          { id: '6', name: 'Zahlen & Zeit', score: 0, items: 0 },
        ]}
      />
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

const SAMPLE_ACHIEVEMENTS: Achievement[] = [
  { key: 'words_10', kind: 'words', target: 10, rubies: 10, progress: 64, unlockedAt: '2026-12-01' },
  { key: 'words_50', kind: 'words', target: 50, rubies: 25, progress: 64, unlockedAt: '2026-12-10' },
  { key: 'words_100', kind: 'words', target: 100, rubies: 50, progress: 64, unlockedAt: null },
  { key: 'streak_7', kind: 'streak', target: 7, rubies: 25, progress: 5, unlockedAt: null },
  { key: 'lessons_1', kind: 'lessons', target: 1, rubies: 10, progress: 3, unlockedAt: '2026-11-20' },
  { key: 'lucky_10', kind: 'lucky', target: 10, rubies: 25, progress: 2, unlockedAt: null },
];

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
