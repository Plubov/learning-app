import { router } from 'expo-router';
import { useCallback } from 'react';

import { AreaChoice } from '@/components/area-choice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { loadChosenAreas } from '@/lib/areas-data';
import { useT } from '@/lib/i18n';

/**
 * Settings → Areas of life: changes the 5 areas of the spider chart on
 * Stats. (The first choice, right after sign-in, is shown by the app's
 * layout with the same page.)
 */
export default function AreasScreen() {
  const { t } = useT();
  const load = useCallback(
    () =>
      loadChosenAreas().then(
        (data) => ({ data: data ?? [], error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data, error } = useFocusQuery(load);

  if (!data) {
    return (
      <Screen>
        <ThemedText themeColor="textSecondary">{error ?? t('common.loading')}</ThemedText>
      </Screen>
    );
  }
  return <AreaChoice initial={data} onSaved={() => router.back()} />;
}
