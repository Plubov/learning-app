import { useCallback, useState } from 'react';

import { ChoiceChips } from '@/components/choice-chips';
import { CostOverview } from '@/components/cost-overview';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { COST_PERIODS, loadUsage, type CostPeriod } from '@/lib/ai-costs';
import { useT } from '@/lib/i18n';

/** AI costs (from Settings): what the learner's AI calls cost, per model and kind of work. */
export default function AiCostsScreen() {
  const theme = useTheme();
  const { t } = useT();
  const [days, setDays] = useState<CostPeriod>(30);
  const load = useCallback(
    () =>
      loadUsage(days).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [days],
  );
  const { data, error } = useFocusQuery(load);
  return (
    <Screen>
      <ChoiceChips
        options={COST_PERIODS}
        value={days}
        label={(n) => t('costs.days', { n })}
        onChange={setDays}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {!data && !error && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      {data && <CostOverview rows={data} />}
    </Screen>
  );
}
