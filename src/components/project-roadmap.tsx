import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActivityList } from '@/components/activity-list';
import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { SuggestionDraft, type Suggestion } from '@/components/suggestion-draft';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { daysUntil } from '@/lib/exam';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';
import { activitiesIn, currentMilestone, MAX_MILESTONES, type Activity, type Milestone } from '@/lib/roadmap';
import type { ProjectPlan } from '@/lib/roadmap-data';

/** What the roadmap's buttons do; the project screen saves, the preview only pretends. */
export type RoadmapActions = {
  toggleActivity: (activity: Activity, done: boolean) => Promise<void>;
  addActivity: (milestone: Milestone, title: string) => Promise<void>;
  markReached: (milestone: Milestone) => Promise<void>;
  addMilestone: (title: string) => Promise<void>;
  openActivity: (activity: Activity) => void;
  startActivity: (activity: Activity) => void;
  /** Starts the timer on a milestone itself; offered only while it has no activities. */
  startMilestone: (milestone: Milestone) => void;
  openMilestone: (milestone: Milestone) => void;
  editGoal: () => void;
  workNow: () => void;
  /** Asks the AI for the missing milestones (a draft; nothing is saved). */
  suggestMilestones: () => Promise<Suggestion[]>;
  addMilestones: (kept: Suggestion[]) => Promise<void>;
  /** Asks the AI for activities of a milestone (a draft). */
  suggestActivities: (milestone: Milestone) => Promise<Suggestion[]>;
  addActivities: (milestone: Milestone, kept: Suggestion[]) => Promise<void>;
};

/**
 * A plain project's page content: the goal card, then the roadmap as
 * numbered steps on a line. The current milestone (the first not reached)
 * is open with its activities; tapping another opens or folds it.
 */
export function ProjectRoadmap({
  plan,
  actions,
  banner,
}: {
  plan: ProjectPlan;
  actions: RoadmapActions;
  /** Shown under the goal (the total-time banner). */
  banner?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useT();
  const current = currentMilestone(plan.milestones);
  const milestones = [...plan.milestones].sort((a, b) => a.position - b.position);

  return (
    <>
      <GoalCard plan={plan} onEdit={actions.editGoal} />
      {banner}

      <ThemedText type="smallBold" style={styles.heading}>
        {t('roadmap.title')}
      </ThemedText>
      {milestones.length === 0 && <ThemedText themeColor="textSecondary">{t('roadmap.empty')}</ThemedText>}
      <View>
        {milestones.map((milestone, index) => (
          <MilestoneStep
            key={milestone.id}
            plan={plan}
            milestone={milestone}
            number={index + 1}
            isCurrent={milestone.id === current?.id}
            last={index === milestones.length - 1}
            actions={actions}
          />
        ))}
      </View>
      {milestones.length < MAX_MILESTONES && <AddMilestone plan={plan} onAdd={actions.addMilestone} />}
      {milestones.length < MAX_MILESTONES && plan.goal.trim() !== '' && (
        <SuggestionDraft
          label={`✨ ${t('suggest.milestones')}`}
          suggest={actions.suggestMilestones}
          add={actions.addMilestones}
        />
      )}
      {milestones.length > 0 && current === null && (
        <ThemedView type="successSoft" style={styles.allDone}>
          <ThemedText style={[styles.allDoneText, { color: theme.success }]}>
            🏁 {t('roadmap.allReached')}
          </ThemedText>
        </ThemedView>
      )}

      <Button title={t('focus.workNow')} onPress={actions.workNow} />
    </>
  );
}

/** The goal, why it matters and the target date; tap to change them. */
function GoalCard({ plan, onEdit }: { plan: ProjectPlan; onEdit: () => void }) {
  const theme = useTheme();
  const { t } = useT();
  const edit = onEdit;
  if (plan.goal.trim() === '') {
    return (
      <ThemedView type="tintSoft" style={styles.goalCard}>
        <ThemedText style={styles.goalText}>{t('goal.missing')}</ThemedText>
        <ThemedText themeColor="textSecondary">{t('goal.missingText')}</ThemedText>
        <Button title={t('goal.set')} onPress={edit} />
      </ThemedView>
    );
  }
  const days = plan.targetDate ? daysUntil(plan.targetDate, new Date()) : null;
  return (
    <PressScale onPress={edit} accessibilityRole="button" accessibilityHint={t('goal.editHint')}>
      {() => (
        <ThemedView type="tintSoft" style={styles.goalCard}>
          <View style={styles.goalLabel}>
            <AppIcon name="goal" size={18} />
            <ThemedText type="smallBold" style={[styles.caps, { color: theme.tint }]}>
              {t('goal.label')}
            </ThemedText>
          </View>
          <ThemedText style={styles.goalText}>{plan.goal}</ThemedText>
          {plan.why && <ThemedText themeColor="textSecondary">{plan.why}</ThemedText>}
          {plan.targetDate && days !== null && (
            <ThemedText type="small" themeColor="textSecondary">
              {days > 0
                ? t('goal.byIn', { date: plan.targetDate, n: days })
                : days === 0
                  ? t('goal.byToday')
                  : t('goal.byPast', { date: plan.targetDate })}
            </ThemedText>
          )}
        </ThemedView>
      )}
    </PressScale>
  );
}

/**
 * One milestone on the roadmap: a numbered dot on a line, its title, date
 * and how many activities are done. Open, it lists the activities.
 */
function MilestoneStep({
  plan,
  milestone,
  number,
  isCurrent,
  last,
  actions,
}: {
  plan: ProjectPlan;
  milestone: Milestone;
  number: number;
  isCurrent: boolean;
  last: boolean;
  actions: RoadmapActions;
}) {
  const theme = useTheme();
  const { t } = useT();
  // null = as the roadmap decides (only the current one open).
  const [openChoice, setOpenChoice] = useState<boolean | null>(null);
  const [reaching, setReaching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = openChoice ?? isCurrent;
  const reached = milestone.reachedAt !== null;
  const activities = activitiesIn(plan.activities, { milestoneId: milestone.id });
  const done = activities.filter((a) => a.doneAt !== null).length;
  const allDone = activities.length > 0 && done === activities.length;
  // Time on the milestone itself and on its activities.
  const spent =
    (plan.milestoneSpentMs.get(milestone.id) ?? 0) +
    activities.reduce((sum, a) => sum + (plan.spentMs.get(a.id) ?? 0), 0);
  const subtitle = [
    milestone.dueDate && t('milestone.due', { date: milestone.dueDate }),
    activities.length > 0 && t('milestone.count', { done, total: activities.length }),
    spent >= 60_000 && t('activity.spent', { time: formatDuration(spent) }),
  ]
    .filter(Boolean)
    .join(' · ');
  const dotColor = reached ? theme.success : isCurrent ? theme.tint : theme.border;

  async function markReached() {
    setReaching(true);
    setError(null);
    try {
      await actions.markReached(milestone);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setReaching(false);
    }
  }

  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: dotColor }]}>
          <ThemedText
            style={[styles.dotText, { color: reached || isCurrent ? theme.onTint : theme.textSecondary }]}>
            {reached ? '✓' : number}
          </ThemedText>
        </View>
        {!last && <View style={[styles.line, { backgroundColor: reached ? theme.success : theme.border }]} />}
      </View>

      <View style={styles.stepBody}>
        <PressScale
          onPress={() => setOpenChoice(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          style={[styles.stepHead]}>
          <ThemedText style={[styles.stepTitle, reached && { color: theme.textSecondary }]}>
            {milestone.title}
          </ThemedText>
          {subtitle !== '' && (
            <ThemedText type="small" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          )}
        </PressScale>

        {open && (
          <View style={styles.stepOpen}>
            <ActivityList
              activities={activities}
              spentMs={plan.spentMs}
              onToggle={actions.toggleActivity}
              onOpen={actions.openActivity}
              onStart={actions.startActivity}
              onAdd={(title) => actions.addActivity(milestone, title)}
            />
            {!reached && (
              <SuggestionDraft
                label={`✨ ${t('suggest.activities')}`}
                suggest={() => actions.suggestActivities(milestone)}
                add={(kept) => actions.addActivities(milestone, kept)}
              />
            )}
            {!reached && activities.length === 0 && (
              <Button
                title={t('milestone.workOn')}
                size="small"
                onPress={() => actions.startMilestone(milestone)}
              />
            )}
            {!reached && (
              <Button
                title={t('milestone.markReached')}
                variant={allDone ? 'primary' : 'secondary'}
                size="small"
                onPress={markReached}
                busy={reaching}
              />
            )}
            {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
            <PressScale
              onPress={() => actions.openMilestone(milestone)}
              accessibilityRole="link"
              hitSlop={Spacing.two}
              style={styles.editLink}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('milestone.edit')} ›
              </ThemedText>
            </PressScale>
          </View>
        )}
      </View>
    </View>
  );
}

function AddMilestone({ plan, onAdd }: { plan: ProjectPlan; onAdd: (title: string) => Promise<void> }) {
  const theme = useTheme();
  const { t } = useT();
  const [adding, setAdding] = useState(plan.milestones.length === 0 && plan.goal.trim() !== '');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (draft.trim() === '') return;
    const title = draft;
    setDraft('');
    setError(null);
    try {
      await onAdd(title);
    } catch (reason) {
      setDraft(title);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <>
      {adding ? (
        <TextField
          placeholder={t('milestone.placeholder')}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          onBlur={() => draft.trim() === '' && setAdding(false)}
          submitBehavior="submit"
          returnKeyType="done"
          maxLength={200}
        />
      ) : (
        <Button title={`＋ ${t('milestone.add')}`} variant="secondary" onPress={() => setAdding(true)} />
      )}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: Spacing.two },
  caps: { textTransform: 'uppercase', letterSpacing: 0.6 },
  goalLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  goalCard: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  goalText: { fontSize: 20, lineHeight: 28, fontWeight: 700 },
  step: { flexDirection: 'row', gap: Spacing.three },
  rail: { width: 32, alignItems: 'center' },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontSize: 15, lineHeight: 20, fontWeight: 700 },
  line: { width: 3, flex: 1, marginVertical: 2, borderRadius: 2 },
  stepBody: { flex: 1, paddingBottom: Spacing.three, gap: Spacing.two },
  stepHead: { minHeight: 32, justifyContent: 'center' },
  stepTitle: { fontSize: 17, lineHeight: 24, fontWeight: 700 },
  stepOpen: { gap: Spacing.two },
  editLink: { alignSelf: 'flex-start' },
  allDone: { borderRadius: Radius.card, padding: Spacing.three },
  allDoneText: { fontWeight: 700, textAlign: 'center' },
});
