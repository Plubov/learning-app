import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { ContinueChoices } from '@/components/continue-choices';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { loadFocusProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';

/** Continue on a course (Focus tab, course page): exercises in the app, or studying alone. */
export default function ContinueScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { t } = useT();
  const theme = useTheme();
  const load = useCallback(
    () =>
      loadFocusProject(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [courseId],
  );
  const { data: project, error } = useFocusQuery(load);
  return (
    <Screen>
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {!project && !error && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      {project && (
        <ContinueChoices
          project={project}
          onExercises={(minutes) =>
            router.push({ pathname: '/long-session/[courseId]', params: { courseId, minutes } })
          }
          onAlone={() => router.push(`/timer/${courseId}`)}
        />
      )}
    </Screen>
  );
}
