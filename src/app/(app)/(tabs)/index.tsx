import { Link, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Ruby3D } from '@/components/session/ruby-3d';
import { StreakIcon } from '@/components/streak-icon';
import { Button } from '@/components/button';
import { ChallengeList } from '@/components/challenge-list';
import { StreakRisk } from '@/components/streak-risk';
import { DailyTile } from '@/components/daily-tile';
import { IconTile } from '@/components/icon-tile';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { ICON_COLORS, Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { greeting } from '@/lib/course-progress';
import { loadHomeCourses } from '@/lib/courses';
import { checkAchievements } from '@/lib/achievements';
import { loadGoalStatus, syncTimeZone, type GoalStatus } from '@/lib/daily-goal';
import { currentCourse, dailyPlan } from '@/lib/daily-session';
import { useT } from '@/lib/i18n';
import { isOnline } from '@/lib/network';
import { loadSessionCardsOrKept } from '@/lib/session-cards';
import { supabase } from '@/lib/supabase';

/** Wraps a loader that throws into the {data, error} form useFocusQuery expects. */
function settled<T>(promise: Promise<T>) {
  return promise.then(
    (data) => ({ data, error: null }),
    (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
  );
}

/**
 * Home tab: only what is needed to get going quickly.
 *   1. greeting, rubies in total and streak
 *   2. the daily session: due flashcards and the next lesson in one study
 *      block of about 10 to 15 minutes (daily-session.ts), the main button
 *   3. the flashcards on their own, smaller (violet, the colour of flashcards)
 *   4. the challenges closest to done, with a link to all of them
 * Today's goal is in the bar at the top of every tab (goal-bar.tsx); every
 * course with its next lesson is in the "Courses & decks" tab.
 */
export default function HomeScreen() {
  const theme = useTheme();
  const { t } = useT();

  // Only for "keep going with one deck" once the day's goal is reached.
  const loadDecks = useCallback(
    () =>
      supabase
        .from('decks')
        .select('id, name, priority')
        .is('removed_at', null)
        .order('priority', { ascending: false })
        .order('created_at'),
    [],
  );
  const { data: decks, error } = useFocusQuery(loadDecks);

  const loadCourses = useCallback(() => settled(loadHomeCourses()), []);
  const { data: courses, error: coursesError } = useFocusQuery(loadCourses);

  // Cards in today's session (due reviews plus new words within the daily
  // limit), loaded exactly like the review screen does; this also keeps
  // them on the phone, and without a connection the kept ones are counted.
  const loadDue = useCallback(() => settled(loadSessionCardsOrKept(0)), []);
  const { data: today } = useFocusQuery(loadDue);

  // A collected challenge reward changes the ruby total: a new version reloads it.
  const [goalVersion, setGoalVersion] = useState(0);
  const loadGoal = useCallback(() => {
    syncTimeZone().catch(() => {}); // see syncTimeZone: retried on the next visit
    // After the status (which may use streak freezes): milestones reached
    // meanwhile, e.g. in a session that was closed early, are celebrated.
    return settled(
      loadGoalStatus().then((status) => {
        checkAchievements();
        return status;
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalVersion]);
  const reloadGoal = useCallback(() => setGoalVersion((v) => v + 1), []);
  const { data: goal } = useFocusQuery(loadGoal);

  const dueCount = today?.cards.length ?? 0;
  const canReview = dueCount > 0 || today?.moreNewAvailable === true;
  let reviewTitle = t('home.review.allDone');
  if (dueCount > 0) {
    reviewTitle = dueCount === 1 ? t('home.review.card') : t('home.review.cards', { n: dueCount });
  } else if (today?.moreNewAvailable) reviewTitle = t('home.review.more');

  // The course to continue: the one worked on last that still has a lesson open.
  const current = courses ? currentCourse(courses) : null;
  // undefined while loading; null when there is nothing to do today.
  // Without a connection (courses not loaded) the daily session is the flashcards alone.
  const plan = today ? (courses ? dailyPlan(courses, dueCount) : coursesError ? dailyPlan([], dueCount) : undefined) : undefined;
  const offline = today?.offline === true || !isOnline();

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.grow}>
          <View style={styles.iconRow}>
            <ThemedText style={[styles.greeting, styles.shrink]}>{t(greeting(new Date().getHours()))}</ThemedText>
            <AppIcon name="wave" size={32} />
          </View>
          <ThemedText themeColor="textSecondary">
            {current ? t('home.nextReady') : t('home.whatLearn')}
          </ThemedText>
        </View>
        {goal && (
          <Link href="/stats" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('home.totalPoints', { n: goal.totalPoints })}. ${goal.streak}-day streak, ${t(`streak.look.${goal.look}`)}. ${t('tabs.stats')}`}
              style={styles.badges}>
              <ThemedView type="backgroundElement" style={styles.badge}>
                <Ruby3D size={22} playKey={goal.totalPoints} />
                <ThemedText style={styles.badgeText}>{goal.totalPoints}</ThemedText>
              </ThemedView>
              <ThemedView type="backgroundElement" style={styles.badge}>
                <StreakIcon look={goal.look} size={36} />
                <ThemedText
                  style={[
                    styles.badgeText,
                    {
                      color:
                        goal.look === 'lit'
                          ? ICON_COLORS.streak.vivid
                          : goal.look === 'ice'
                            ? ICON_COLORS.streakIce.deep
                            : theme.textSecondary,
                    },
                  ]}>
                  {goal.mode === 'weekly' ? t('streak.weeksShort', { n: goal.streak }) : goal.streak}
                </ThemedText>
                {goal.freezes > 0 && (
                  <View style={styles.iconRow} accessibilityLabel={t('streak.freezes', { n: goal.freezes })}>
                    <AppIcon name="freeze" size={18} />
                    {goal.freezes > 1 && <ThemedText type="smallBold">{goal.freezes}</ThemedText>}
                  </View>
                )}
              </ThemedView>
            </Pressable>
          </Link>
        )}
      </View>

      {offline ? (
        <ThemedText themeColor="textSecondary">{t('home.offline')}</ThemedText>
      ) : (
        (error ?? coursesError) && <ThemedText style={{ color: theme.danger }}>{error ?? coursesError}</ThemedText>
      )}

      {/* A freeze covered missed days just now: said once. */}
      {goal && goal.frozeNow.length > 0 && (
        <ThemedView type="backgroundElement" style={[styles.card, styles.cardHead]}>
          <AppIcon name="freeze" size={32} />
          <ThemedText style={styles.grow}>
            {goal.frozeNow.length === 1 ? t('streak.froze') : t('streak.frozeMany', { n: goal.frozeNow.length })}
          </ThemedText>
        </ThemedView>
      )}

      {/* The streak runs out unless today's goal is met (weekly: when every day left is needed). */}
      {goal && streakAtRisk(goal) && (
        <StreakRisk
          streak={goal.streak}
          pointsLeft={Math.max(0, goal.pointsGoal - goal.todayPoints)}
          freezes={goal.freezes}
          daysNeeded={goal.mode === 'weekly' ? goal.weeklyDays - goal.thisWeek : undefined}
        />
      )}

      {/* Shown when there is something to do, or to say so once courses exist. */}
      {plan !== undefined && (plan !== null || (courses?.length ?? 0) > 0) && <DailyTile plan={plan} />}

      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.cardHead}>
          <IconTile icon="cards" background="flashcardsSoft" size={40} />
          <View style={styles.grow}>
            <ThemedText style={styles.cardTitle}>{t('home.review.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {dueCount > 0 ? t('home.review.due') : t('home.review.none')}
            </ThemedText>
          </View>
        </View>
        {/* Below the text, so the title and the note keep the whole width. */}
        <Button
          title={reviewTitle}
          tone="flashcards"
          variant="secondary"
          onPress={() => router.push('/review')}
          disabled={!canReview}
        />
        {goal?.metToday && decks && decks.length > 0 && (
          // The day's goal is reached (by reviews of all active decks
          // together, or by points); the learner picks what to go on with.
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {t('home.keepGoing')}
            </ThemedText>
            <View style={styles.chips}>
              {decks.map((deck) => (
                <PressScale
                  key={deck.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/review', params: { deckId: deck.id } })}
                  style={[
                    styles.chip,
                    styles.iconRow,
                    { backgroundColor: theme.flashcardsSoft },
                  ]}>
                  {deck.priority && <AppIcon name="star" size={16} />}
                  <ThemedText type="small" numberOfLines={1} style={styles.shrink}>
                    {deck.name}
                  </ThemedText>
                </PressScale>
              ))}
            </View>
          </>
        )}
      </ThemedView>

      <View style={styles.sectionHead}>
        <AppIcon name="challenge" size={24} />
        <ThemedText style={[styles.cardTitle, styles.grow]}>{t('challenge.title')}</ThemedText>
        <Link href="/challenges" asChild>
          <Pressable accessibilityRole="link" hitSlop={Spacing.two}>
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {t('challenge.all')} ›
            </ThemedText>
          </Pressable>
        </Link>
      </View>
      <ChallengeList limit={3} onCollected={reloadGoal} />

      {courses?.length === 0 && (
        <ThemedView type="backgroundElement" style={styles.card}>
          <View style={styles.cardHead}>
            <IconTile icon="lesson" size={44} />
            <ThemedText style={[styles.cardTitle, styles.grow]}>{t('home.firstCourse.title')}</ThemedText>
          </View>
          <ThemedText themeColor="textSecondary">{t('home.firstCourse.text')}</ThemedText>
          <Button title={t('home.firstCourse.button')} onPress={() => router.push('/courses/new')} />
        </ThemedView>
      )}
    </Screen>
  );
}

/**
 * Whether the streak ends unless the learner practises: daily, today's goal
 * is not met yet; weekly, every day left in the week is needed.
 */
function streakAtRisk(goal: GoalStatus): boolean {
  if (goal.streak === 0 || goal.metToday) return false;
  if (goal.mode === 'daily') return true;
  const needed = goal.weeklyDays - goal.thisWeek;
  return needed > 0 && needed >= goal.daysLeft;
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },

  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  greeting: { fontSize: 28, lineHeight: 36, fontWeight: 700 },
  badges: { flexDirection: 'row', gap: Spacing.two },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  badgeText: { fontSize: 18, lineHeight: 26, fontWeight: 700 },

  card: { padding: Spacing.three, borderRadius: Radius.card, gap: Spacing.three },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  cardTitle: { fontSize: 17, lineHeight: 24, fontWeight: 600 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    maxWidth: '100%',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
  },
});
