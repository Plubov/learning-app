import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UnfoldCard } from '@/components/unfold-card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import {
  failedPercent,
  groupCosts,
  KIND_LABELS,
  kindOfTask,
  money,
  type CostGroup,
  type CostKind,
  type UsageRow,
} from '@/lib/ai-costs';
import { useT } from '@/lib/i18n';

type Grouping = 'models' | 'kinds';

/**
 * What the AI calls of a period cost: the total, then a card per model (or
 * per kind of work) with its cost, its average per call and how many calls
 * failed. Tapping a card shows what it was used for and why the latest
 * failed call failed.
 */
export function CostOverview({ rows }: { rows: readonly UsageRow[] }) {
  const { t } = useT();
  const { cardShadow } = useTokens();
  const [view, setView] = useState<Grouping>('models');
  const total = rows.reduce((sum, row) => sum + row.cost, 0);
  const calls = rows.reduce((sum, row) => sum + row.calls, 0);
  const unpriced = rows.reduce((sum, row) => sum + row.unpriced, 0);

  if (calls === 0) return <ThemedText themeColor="textSecondary">{t('costs.none')}</ThemedText>;

  const kindName = (kind: CostKind) => t(KIND_LABELS[kind]);
  return (
    <>
      <ThemedView type="backgroundElement" style={[styles.total, cardShadow]}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('costs.total')}
        </ThemedText>
        <ThemedText style={styles.amount}>{money(total)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('costs.calls', { n: calls })}
          {unpriced > 0 ? ` · ${t('costs.unpriced', { n: unpriced })}` : ''}
        </ThemedText>
      </ThemedView>

      <ChoiceChips
        options={['models', 'kinds'] as const}
        value={view}
        label={(option) => t(option === 'models' ? 'costs.byModel' : 'costs.byKind')}
        onChange={setView}
      />

      {view === 'models'
        ? groupCosts(rows, (row) => row.model).map((group) => (
            <CostCard
              key={group.key}
              name={group.key}
              group={group}
              parts={groupCosts(rows.filter((row) => row.model === group.key), (row) => kindOfTask(row.task)).map(
                (part) => ({ ...part, key: kindName(part.key) }),
              )}
            />
          ))
        : groupCosts(rows, (row) => kindOfTask(row.task)).map((group) => (
            <CostCard
              key={group.key}
              name={kindName(group.key)}
              group={group}
              parts={groupCosts(rows.filter((row) => kindOfTask(row.task) === group.key), (row) => row.model)}
            />
          ))}
    </>
  );
}

function CostCard({ name, group, parts }: { name: string; group: CostGroup; parts: CostGroup[] }) {
  const { t } = useT();
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const percent = failedPercent(group);
  return (
    <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
      <UnfoldCard
        hint={t('costs.hint')}
        header={
          <View style={styles.head}>
            <View style={styles.row}>
              <ThemedText style={[styles.name, styles.grow]} numberOfLines={2}>
                {name}
              </ThemedText>
              <ThemedText style={styles.name}>{amount(group, t('costs.unknown'))}</ThemedText>
            </View>
            <ProgressBar value={group.share} />
            <ThemedText type="small" themeColor="textSecondary">
              {group.avgCost !== null
                ? t('models.used', { n: group.calls, cost: money(group.avgCost) })
                : t('models.usedNoCost', { n: group.calls })}
            </ThemedText>
            {group.failed > 0 && (
              <ThemedText type="small" style={{ color: theme.danger }}>
                {t('costs.failed', { n: group.failed, percent })}
              </ThemedText>
            )}
          </View>
        }>
        {parts.map((part) => (
          <View key={part.key} style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.grow}>
              {part.key} · {part.calls}×
            </ThemedText>
            <ThemedText type="smallBold">{amount(part, t('costs.unknown'))}</ThemedText>
          </View>
        ))}
        {group.lastError && (
          <ThemedText type="small" themeColor="textSecondary">
            {t('costs.lastError', { reason: group.lastError })}
          </ThemedText>
        )}
      </UnfoldCard>
    </ThemedView>
  );
}

/** The cost, or "unknown" when no call has a known price. */
function amount(group: CostGroup, unknown: string): string {
  return group.avgCost === null ? unknown : money(group.cost);
}

const styles = StyleSheet.create({
  total: { borderRadius: Radius.sheet, padding: Spacing.four, gap: 2 },
  amount: { fontSize: 36, lineHeight: 46, fontWeight: 600 },
  card: { borderRadius: Radius.card, padding: Spacing.three },
  head: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  grow: { flex: 1 },
  name: { fontWeight: 600 },
});
