import { useCallback } from 'react';

import { FocusOverview, FocusTop } from '@/components/focus-overview';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { loadFocus } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';

/**
 * The Focus tab: every course and project as a row with the time
 * studied today and this week against its goal, and Continue. A course asks
 * how to work (long exercise session or alone, see continue/[courseId]); a
 * project starts the timer. Tapping the row opens its page; holding it
 * (right click on a computer) its settings. At the top the study time of
 * the last 7 days. Only what was achieved is shown,
 * never what is still missing.
 */
export default function FocusScreen() {
  const { t } = useT();
  const theme = useTheme();
  const load = useCallback(
    () =>
      loadFocus().then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data, error, loading } = useFocusQuery(load);

  return (
    <Screen top={<FocusTop week={data?.week ?? null} />} filledTop>
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {loading && !data && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      {data && <FocusOverview projects={data.projects} />}
    </Screen>
  );
}
