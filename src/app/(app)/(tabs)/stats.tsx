import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AchievementGrid } from '@/components/achievements';
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { AreaRadar } from '@/components/area-radar';
import { PressScale } from '@/components/press-scale';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import {
  loadGoalStatus,
  MAX_DAILY_GOAL,
  MAX_DAILY_POINTS,
  MIN_DAILY_GOAL,
  MIN_DAILY_POINTS,
  setDailyGoal,
  setDailyPoints,
  setStreakMode,
  type GoalStatus,
} from '@/lib/daily-goal';
import { AREA_CHART_DAYS, loadAreaChart, type AreaChart } from '@/lib/areas-data';
import { SESSION_CARD_TYPES } from '@/lib/session-cards';
import {
  barHeights,
  formatDuration,
  rememberedPercent,
  weekdayLabel,
  type ReviewStats,
} from '@/lib/stats';
import { supabase } from '@/lib/supabase';
import { deviceTimeZone } from '@/lib/time-zone';
import { loadAchievements } from '@/lib/achievements';
import { useT } from '@/lib/i18n';

const CHART_DAYS = 14;
const CHART_HEIGHT = 120;
/** How much one press of − or + changes the daily goal. */
const GOAL_STEP = 5;
const POINTS_STEP = 10;

export default function StatsScreen() {
  const theme = useTheme();
  const { t, language } = useT();
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('review_stats', {
      p_time_zone: deviceTimeZone(),
      p_card_types: SESSION_CARD_TYPES,
      p_days: CHART_DAYS,
    });
    // The function returns jsonb, which the generated types only know as
    // "Json"; its exact shape is documented in the review_stats migration.
    return { data: data as unknown as ReviewStats | null, error };
  }, []);
  const { data: stats, error, loading } = useFocusQuery(load);

  const loadGoal = useCallback(
    () =>
      loadGoalStatus().then(
        (status) => ({ data: status, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data: goalStatus } = useFocusQuery<GoalStatus>(loadGoal);

  const loadBadges = useCallback(
    () =>
      loadAchievements().then(
        (list) => ({ data: list, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data: achievements } = useFocusQuery(loadBadges);

  const loadAreas = useCallback(
    () =>
      loadAreaChart().then(
        (chart) => ({ data: chart, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data: areaChart } = useFocusQuery<AreaChart | null>(loadAreas);

  if (error) {
    return (
      <Screen>
        <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>
      </Screen>
    );
  }
  if (loading || !stats) {
    return (
      <Screen>
        <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
      </Screen>
    );
  }

  const { today, days, items, due } = stats;
  const todayRemembered = rememberedPercent(today.reviews, today.again);
  const periodReviews = days.reduce((sum, d) => sum + d.reviews, 0);
  const periodAgain = days.reduce((sum, d) => sum + d.again, 0);
  const periodRemembered = rememberedPercent(periodReviews, periodAgain);
  const heights = barHeights(
    days.map((d) => d.reviews),
    CHART_HEIGHT,
  );

  return (
    <Screen>
      {areaChart && (
        <>
          <ThemedText type="smallBold">{t('area.chartTitle', { n: AREA_CHART_DAYS })}</ThemedText>
          <AreaRadar values={areaChart.values} />
          {areaChart.outside > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              {t('area.outside', { n: areaChart.outside })}
            </ThemedText>
          )}
        </>
      )}

      {goalStatus && <DailyGoal status={goalStatus} />}

      {achievements && achievements.length > 0 && <AchievementGrid achievements={achievements} />}

      <ThemedText type="smallBold">{t('stats.today')}</ThemedText>
      <View style={styles.tiles}>
        <Tile value={today.reviews} label={t('stats.reviews')} color="tint" />
        <Tile value={today.new_items} label={t('stats.newWords')} color="flashcards" />
        <Tile
          value={todayRemembered === null ? '–' : `${todayRemembered}%`}
          label={t('stats.remembered')}
          color="info"
        />
        <Tile value={formatDuration(today.duration_ms)} label={t('stats.studied')} color="warm" />
      </View>

      <ThemedText type="smallBold">{t('stats.lastDays', { n: CHART_DAYS })}</ThemedText>
      <ThemedView type="backgroundElement" style={styles.chartBox}>
        <View style={[styles.chart, { height: CHART_HEIGHT + 16 }]}>
          {days.map((day, index) => (
            <View key={day.date} style={styles.column}>
              {day.reviews > 0 && <ThemedText style={styles.barValue}>{day.reviews}</ThemedText>}
              <View
                style={[styles.bar, { height: heights[index], backgroundColor: theme.tint }]}
              />
            </View>
          ))}
        </View>
        <View style={styles.labels}>
          {days.map((day) => (
            <ThemedText key={day.date} themeColor="textSecondary" style={styles.dayLabel}>
              {weekdayLabel(day.date, language)}
            </ThemedText>
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('stats.periodReviews', { n: periodReviews })}
          {periodRemembered !== null && t('stats.periodRemembered', { p: periodRemembered })}
        </ThemedText>
      </ThemedView>

      <ThemedText type="smallBold">{t('stats.words')}</ThemedText>
      <View style={styles.tiles}>
        <Tile value={items.known} label={t('stats.known')} color="success" />
        <Tile value={items.learning} label={t('stats.learning')} color="warm" />
        <Tile value={items.not_started} label={t('stats.notStarted')} />
      </View>

      <ThemedText type="smallBold">{t('stats.comingUp')}</ThemedText>
      <View style={styles.tiles}>
        <Tile value={due.tomorrow} label={t('stats.tomorrow')} color="info" />
        <Tile value={due.next_7_days} label={t('stats.next7')} color="info" />
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {t('stats.explain')}
      </ThemedText>

    </Screen>
  );
}

/**
 * Streak and points tiles, and the − / + controls for the two daily goals:
 * reviews per day and points per day.
 */
function DailyGoal({ status }: { status: GoalStatus }) {
  const theme = useTheme();
  const { t } = useT();
  // The goals as last chosen on this screen; saved in the background.
  const [goal, setGoal] = useState(status.goal);
  const [pointsGoal, setPointsGoal] = useState(status.pointsGoal);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState(status.mode);
  const [weeklyDays, setWeeklyDays] = useState(status.weeklyDays);

  /** Saves the kind of streak; shown at once, undone if saving fails. */
  function changeStreak(nextMode: 'daily' | 'weekly', nextDays = weeklyDays) {
    const before = { mode, weeklyDays };
    setMode(nextMode);
    setWeeklyDays(nextDays);
    setError(null);
    setStreakMode(nextMode, nextDays).catch((reason: unknown) => {
      setMode(before.mode);
      setWeeklyDays(before.weeklyDays);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  function change(by: number) {
    const next = Math.min(MAX_DAILY_GOAL, Math.max(MIN_DAILY_GOAL, goal + by));
    if (next === goal) return;
    const previous = goal;
    setGoal(next);
    setError(null);
    setDailyGoal(next).catch((reason: unknown) => {
      setGoal(previous);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  function changePoints(by: number) {
    const next = Math.min(MAX_DAILY_POINTS, Math.max(MIN_DAILY_POINTS, pointsGoal + by));
    if (next === pointsGoal) return;
    const previous = pointsGoal;
    setPointsGoal(next);
    setError(null);
    setDailyPoints(next).catch((reason: unknown) => {
      setPointsGoal(previous);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  return (
    <>
      <ThemedText type="smallBold">{t('stats.dailyGoal')}</ThemedText>
      <View style={styles.tiles}>
        <Tile
          icon={status.streak > 0 ? 'streak' : undefined}
          value={status.streak}
          label={
            status.streak === 0
              ? t('stats.noStreak')
              : status.mode === 'weekly'
                ? t('streak.weeks', { n: status.streak })
                : t('goal.streak', { n: status.streak })
          }
        />
        <Tile value={status.longest} label={t('stats.longest')} />
        <Tile icon="ruby" value={status.todayPoints} label={t('stats.pointsToday')} />
        <Tile icon="ruby" value={status.totalPoints} label={t('stats.pointsTotal')} />
      </View>
      <ThemedView type="backgroundElement" style={styles.goalRow}>
        <StepButton
          label="−"
          onPress={() => changePoints(-POINTS_STEP)}
          disabled={pointsGoal <= MIN_DAILY_POINTS}
        />
        <View style={styles.goalText}>
          <ThemedText style={styles.tileValue}>{pointsGoal}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('stats.pointsADay')}
          </ThemedText>
        </View>
        <StepButton
          label="+"
          onPress={() => changePoints(POINTS_STEP)}
          disabled={pointsGoal >= MAX_DAILY_POINTS}
        />
      </ThemedView>
      <ThemedView type="backgroundElement" style={styles.goalRow}>
        <StepButton label="−" onPress={() => change(-GOAL_STEP)} disabled={goal <= MIN_DAILY_GOAL} />
        <View style={styles.goalText}>
          <ThemedText style={styles.tileValue}>{goal}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('stats.reviewsADay')}
          </ThemedText>
        </View>
        <StepButton label="+" onPress={() => change(GOAL_STEP)} disabled={goal >= MAX_DAILY_GOAL} />
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary">
        {t('stats.goalExplain')}
      </ThemedText>

      <ThemedText type="smallBold">{t('streak.kind')}</ThemedText>
      <View style={styles.modeRow}>
        {(['daily', 'weekly'] as const).map((option) => (
          <PressScale
            key={option}
            onPress={() => changeStreak(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: mode === option }}
            style={[
              styles.mode,
              { borderColor: mode === option ? theme.tint : theme.border },
              mode === option && { backgroundColor: theme.tintSoft },
            ]}>
            <ThemedText type="smallBold" style={mode === option ? { color: theme.tint } : undefined}>
              {t(option === 'daily' ? 'streak.daily' : 'streak.weekly')}
            </ThemedText>
          </PressScale>
        ))}
      </View>
      {mode === 'weekly' && (
        <ThemedView type="backgroundElement" style={styles.goalRow}>
          <StepButton
            label="−"
            onPress={() => changeStreak('weekly', weeklyDays - 1)}
            disabled={weeklyDays <= 1}
          />
          <View style={styles.goalText}>
            <ThemedText style={styles.tileValue}>{weeklyDays}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('streak.daysAWeek')}
            </ThemedText>
          </View>
          <StepButton
            label="+"
            onPress={() => changeStreak('weekly', weeklyDays + 1)}
            disabled={weeklyDays >= 7}
          />
        </ThemedView>
      )}
      <View style={styles.freezeRow}>
        <AppIcon name="freeze" size={28} />
        <ThemedText type="small" themeColor="textSecondary" style={styles.grow}>
          {t('streak.freezeExplain', { n: status.freezes })}
        </ThemedText>
      </View>
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </>
  );
}

function StepButton(props: { label: string; onPress: () => void; disabled: boolean }) {
  const theme = useTheme();
  const { t } = useT();
  return (
    <PressScale
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={t(props.label === '+' ? 'stats.raise' : 'stats.lower')}
      small
      style={[styles.step, { borderColor: theme.border }, props.disabled && styles.dimmed]}>
      <ThemedText style={styles.stepLabel}>{props.label}</ThemedText>
    </PressScale>
  );
}

/** A number with its label; `color` colours the number (tiles with an icon keep the text colour). */
function Tile({
  value,
  label,
  icon,
  color,
}: {
  value: number | string;
  label: string;
  icon?: AppIconName;
  color?: ThemeColor;
}) {
  const theme = useTheme();
  return (
    <ThemedView type="backgroundElement" style={styles.tile}>
      <View style={styles.tileRow}>
        {icon && <AppIcon name={icon} size={26} />}
        <ThemedText style={[styles.tileValue, color && { color: theme[color] }]}>{value}</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  modeRow: { flexDirection: 'row', gap: Spacing.two },
  mode: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Radius.control,
    borderWidth: 2,
  },
  freezeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  // Two tiles per row on a phone, up to four on a wide screen.
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  tileRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // Figures of equal width, so numbers line up and do not jump as they change.
  tileValue: { fontSize: 26, lineHeight: 32, fontWeight: 700, fontVariant: ['tabular-nums'] },
  chartBox: { padding: Spacing.three, borderRadius: Radius.card, gap: Spacing.two },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.half },
  column: { flex: 1, alignItems: 'center' },
  bar: { width: '70%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  barValue: { fontSize: 10, lineHeight: 14 },
  labels: { flexDirection: 'row', gap: Spacing.half },
  dayLabel: { flex: 1, textAlign: 'center', fontSize: 10, lineHeight: 14 },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  goalText: { alignItems: 'center' },
  step: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 24, lineHeight: 28 },
  dimmed: { opacity: 0.4 },
});
