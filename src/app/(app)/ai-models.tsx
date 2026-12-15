import { useCallback, useState } from 'react';

import { ModelTierPicker } from '@/components/model-tier-picker';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { chooseModel, listModels, type ModelTier } from '@/lib/ai';
import { useT } from '@/lib/i18n';

const TIERS: readonly ModelTier[] = ['light', 'plan'];

/**
 * AI models (from Settings): for the light tasks (lessons, practice, chat,
 * translations) and the plan tasks (course plans, homework checks) the
 * learner picks the standard or one of the models the server allows. Each
 * shows its price and the learner's own calls and average cost, so models
 * can be compared: switch, study a little, switch back.
 */
export default function AiModelsScreen() {
  const theme = useTheme();
  const { t } = useT();
  const [reload, setReload] = useState(0);
  const load = useCallback(
    () =>
      listModels().then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reload],
  );
  const { data, error } = useFocusQuery(load);

  if (!data) {
    return (
      <Screen>
        <ThemedText style={error ? { color: theme.danger } : undefined} themeColor="textSecondary">
          {error ?? t('common.loading')}
        </ThemedText>
      </Screen>
    );
  }
  return (
    <Screen>
      <ThemedText themeColor="textSecondary">{t('models.intro')}</ThemedText>
      {TIERS.map((tier) => (
        <ModelTierPicker
          key={tier}
          tier={tier}
          models={data[tier]}
          choose={async (id) => {
            await chooseModel(tier, id);
            setReload((n) => n + 1);
          }}
        />
      ))}
    </Screen>
  );
}
