import { Link, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { StreakIcon } from '@/components/streak-icon';
import { Button } from '@/components/button';
import { ChallengeList } from '@/components/challenge-list';
import { StreakRisk } from '@/components/streak-risk';
import { DailyHero } from '@/components/daily-hero';
import { GoalRow } from '@/components/goal-row';
import { IconTile } from '@/components/icon-tile';
import { ListRows } from '@/components/list-rows';
import { Screen } from '@/components/screen';
import { ScreenTop } from '@/components/screen-top';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { greeting } from '@/lib/course-progress';
import { loadHomeCourses } from '@/lib/courses';
import { checkAchievements } from '@/lib/achievements';
import { loadGoalStatus, syncTimeZone, type GoalStatus } from '@/lib/daily-goal';
import { dailyPlan } from '@/lib/daily-session';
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
 *   1. the block of colour: greeting, rubies, streak, and the daily session
 *      (due flashcards and the next lesson in one study block of about 10
 *      to 15 minutes, daily-session.ts) with the main button
 *   2. a plain list: today's goal (tap it for the last 7 days), the
 *      flashcards on their own, the challenges closest to done
 * Every course with its next lesson is in the "Courses" tab.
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
  let reviewNote = t('home.review.allDone');
  if (dueCount > 0) reviewNote = dueCount === 1 ? t('home.review.due1') : t('home.review.dueN', { n: dueCount });
  else if (today?.moreNewAvailable) reviewNote = t('home.review.more');

  // undefined while loading; null when there is nothing to do today.
  // Without a connection (courses not loaded) the daily session is the flashcards alone.
  const plan = today ? (courses ? dailyPlan(courses, dueCount) : coursesError ? dailyPlan([], dueCount) : undefined) : undefined;
  const offline = today?.offline === true || !isOnline();

  // Daily session and greeting in one block of colour.
  const showPlan = plan !== undefined && (plan !== null || (courses?.length ?? 0) > 0);
  const top = (
    <ScreenTop
      filled
      large={false}
      title={t(greeting(new Date().getHours()))}
      right={
        goal && (
          <Link href="/stats" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('home.totalPoints', { n: goal.totalPoints })}. ${goal.streak}-day streak, ${t(`streak.look.${goal.look}`)}. ${t('tabs.stats')}`}
              style={styles.badges}>
              <View style={styles.badge}>
                <AppIcon name="ruby" size={18} color={theme.onHero} />
                <ThemedText style={[styles.badgeText, { color: theme.onHero }]}>{goal.totalPoints}</ThemedText>
              </View>
              <View style={styles.badge}>
                <StreakIcon look={goal.look} size={18} color={theme.onHero} />
                <ThemedText style={[styles.badgeText, { color: theme.onHero }]}>
                  {goal.mode === 'weekly' ? t('streak.weeksShort', { n: goal.streak }) : goal.streak}
                </ThemedText>
              </View>
              {goal.freezes > 0 && goal.look !== 'ice' && (
                <View style={styles.badge} accessibilityLabel={t('streak.freezes', { n: goal.freezes })}>
                  <AppIcon name="freeze" size={18} color={theme.onHero} />
                  {goal.freezes > 1 && (
                    <ThemedText style={[styles.badgeText, { color: theme.onHero }]}>{goal.freezes}</ThemedText>
                  )}
                </View>
              )}
            </Pressable>
          </Link>
        )
      }>
      {showPlan && plan !== undefined ? (
        <DailyHero plan={plan} />
      ) : (
        <ThemedText style={[styles.ask, { color: theme.onHero }]}>
          {plan === undefined ? t('common.loading') : t('home.whatLearn')}
        </ThemedText>
      )}
    </ScreenTop>
  );

  return (
    <Screen top={top} filledTop>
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

      <View style={styles.list}>
        <ListRows>
          {goal && <GoalRow goal={goal} />}
          <View style={styles.rowBlock}>
            <View style={styles.cardHead}>
              <IconTile icon="cards" size={40} />
              <View style={styles.grow}>
                <ThemedText style={styles.cardTitle}>{t('home.review.title')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {reviewNote}
                </ThemedText>
              </View>
              {canReview && (
                <Button
                  title={t('home.review.start')}
                  variant="secondary"
                  size="small"
                  onPress={() => router.push('/review')}
                />
              )}
            </View>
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
                      style={[styles.chip, { backgroundColor: theme.tintSoft }]}>
                      {deck.priority && <AppIcon name="star" size={14} />}
                      <ThemedText type="small" numberOfLines={1} style={styles.shrink}>
                        {deck.name}
                      </ThemedText>
                    </PressScale>
                  ))}
                </View>
              </>
            )}
          </View>
          <View style={styles.sectionHead}>
            <ThemedText style={[styles.sectionTitle, styles.grow]}>{t('challenge.title')}</ThemedText>
            <Button
              title={t('challenge.all')}
              variant="secondary"
              size="mini"
              onPress={() => router.push('/challenges')}
            />
          </View>
        </ListRows>
        <ChallengeList limit={3} onCollected={reloadGoal} />
      </View>

      {courses?.length === 0 && (
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText style={styles.cardTitle}>{t('home.firstCourse.title')}</ThemedText>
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
  badges: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.one },
  badge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  badgeText: { fontSize: 15, lineHeight: 22, fontWeight: 600 },
  ask: { fontSize: 28, lineHeight: 36, fontWeight: 500 },

  // The list stands a little further in than cards do, like the block above.
  list: { paddingHorizontal: Spacing.two, paddingTop: Spacing.three, gap: Spacing.three },
  rowBlock: { gap: Spacing.three },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: 600 },
  card: { padding: Spacing.three, borderRadius: Radius.card, gap: Spacing.three },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  cardTitle: { fontWeight: 600 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
});
