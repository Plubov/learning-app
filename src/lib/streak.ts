/**
 * Daily goal and streak: pure functions on calendar dates in "YYYY-MM-DD"
 * form (no database or device access, so they can be unit tested).
 *
 * Rule: a day counts when one of its two goals was met: the number of
 * reviews, or the number of points (earned by reviews and by practice). The streak
 * is the number of days in a row that count, ending today, or ending
 * yesterday while today's goal is not met yet (the streak is not lost until
 * the day is over).
 */

/** The calendar date of a moment in the device's time zone. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The date `days` days after (or before, if negative) the given date. */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  // UTC has no daylight saving, so adding whole days is exact.
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Days in a row with the goal met, ending today or yesterday. */
export function currentStreak(metDates: readonly string[], today: string): number {
  const met = new Set(metDates);
  let day = met.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (met.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** The longest run of consecutive days with the goal met. */
export function longestStreak(metDates: readonly string[]): number {
  const sorted = [...new Set(metDates)].sort();
  let longest = 0;
  let run = 0;
  sorted.forEach((date, index) => {
    run = index > 0 && addDays(sorted[index - 1], 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}

/** Progress towards today's goal between 0 and 1, for a progress bar. */
export function goalProgress(reviews: number, goal: number): number {
  if (goal <= 0) return 1;
  return Math.min(1, Math.max(0, reviews / goal));
}

/**
 * Progress towards today counting for the streak, between 0 and 1: the
 * further of the two goals, because reaching either one is enough.
 */
export function dayProgress(
  reviews: number,
  goal: number,
  points: number,
  pointsGoal: number,
): number {
  return Math.max(goalProgress(reviews, goal), goalProgress(points, pointsGoal));
}

/** A streak freeze is earned for every this many days in a row with the goal met. */
export const FREEZE_EVERY = 7;
/** At most this many freezes are held at once. */
export const MAX_FREEZES = 2;

/**
 * Streak freezes: how many the learner holds, and the missed days that
 * freezes should cover now. One is earned for every FREEZE_EVERY days in a
 * row with the goal met (at most MAX_FREEZES held); each covered day uses
 * one. Missed days are covered only when there are enough freezes for all
 * of them since the last day that counted (otherwise the streak is over
 * anyway and the freezes are kept). Today is never covered: it is not over.
 * @param metDates days with the goal met
 * @param frozenDates days already covered by a freeze
 */
export function freezeState(
  metDates: readonly string[],
  frozenDates: readonly string[],
  today: string,
): { held: number; toUse: string[] } {
  const met = new Set(metDates);
  const frozen = new Set(frozenDates);
  const known = [...met, ...frozen].filter((day) => day < today).sort();
  let held = 0;
  let run = 0;
  let lastCounted: string | null = null;
  if (known.length > 0) {
    const yesterday = addDays(today, -1);
    for (let day = known[0]; day <= yesterday; day = addDays(day, 1)) {
      if (met.has(day)) {
        run += 1;
        lastCounted = day;
        if (run % FREEZE_EVERY === 0) held = Math.min(MAX_FREEZES, held + 1);
      } else if (frozen.has(day)) {
        held = Math.max(0, held - 1);
        lastCounted = day;
      } else {
        run = 0;
      }
    }
  }
  const toUse: string[] = [];
  if (lastCounted) {
    for (let day = addDays(lastCounted, 1); day < today; day = addDays(day, 1)) toUse.push(day);
  }
  if (toUse.length === 0 || toUse.length > held) {
    toUse.length = 0;
  } else {
    held -= toUse.length;
  }
  // Today's goal can earn one too: the run goes on when yesterday counted
  // (or is covered now).
  if (met.has(today)) {
    const continues = lastCounted === addDays(today, -1) || toUse.length > 0;
    if ((continues ? run + 1 : 1) % FREEZE_EVERY === 0) held = Math.min(MAX_FREEZES, held + 1);
  }
  return { held, toUse };
}

/** Day of the week, 1 = Monday … 7 = Sunday. */
function weekday(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  const sunday0 = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return sunday0 === 0 ? 7 : sunday0;
}

/**
 * The weekly streak: weeks (Monday to Sunday) in a row with the goal met on
 * at least `daysPerWeek` days, ending this week once it is reached, or last
 * week while this week is still open. Also this week's days so far and the
 * days left in it (today included).
 * @param countedDates days with the goal met or covered by a freeze
 */
export function weeklyStreak(
  countedDates: readonly string[],
  today: string,
  daysPerWeek: number,
): { streak: number; thisWeek: number; daysLeft: number } {
  const perWeek = new Map<string, number>();
  for (const day of new Set(countedDates)) {
    const monday = addDays(day, 1 - weekday(day));
    perWeek.set(monday, (perWeek.get(monday) ?? 0) + 1);
  }
  const thisMonday = addDays(today, 1 - weekday(today));
  const thisWeek = perWeek.get(thisMonday) ?? 0;
  let week = thisWeek >= daysPerWeek ? thisMonday : addDays(thisMonday, -7);
  let streak = 0;
  while ((perWeek.get(week) ?? 0) >= daysPerWeek) {
    streak += 1;
    week = addDays(week, -7);
  }
  return { streak, thisWeek, daysLeft: 8 - weekday(today) };
}

/**
 * How the streak flame looks today, so it is clear at a glance whether
 * today is done:
 *   lit   today's goal is met (weekly mode: also when this week is done)
 *   ice   not yet, and the streak only lives because a freeze covered
 *         yesterday (it is "on ice")
 *   open  not yet: an empty outline that lights up once the goal is met
 */
export type StreakLook = 'lit' | 'ice' | 'open';

export function streakLook(input: {
  metToday: boolean;
  frozenDates: readonly string[];
  today: string;
  weekDone?: boolean;
}): StreakLook {
  if (input.metToday || input.weekDone) return 'lit';
  return input.frozenDates.includes(addDays(input.today, -1)) ? 'ice' : 'open';
}
