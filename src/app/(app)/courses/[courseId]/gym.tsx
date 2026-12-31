import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { PracticeSession } from '@/components/session/practice-session';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { loadGymData, type GymData } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import type { FlowPage } from '@/lib/lesson-flow';
import { reviewStopRun } from '@/lib/lesson-run';

type Session = { data: GymData; pages: FlowPage[]; lessonOf: Map<string, string | null> };

/**
 * The Gym of a course: a short round on the learner's weakest items of the
 * whole course, including words they added themselves (see gym.ts). Built
 * like a review stop from questions already written, so no AI is needed and
 * it can be done as often as the learner likes. Full screen, like a lesson.
 */
export default function GymScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadGymData(courseId).then(
      (data) => {
        if (active) setSession({ data, ...reviewStopRun(data) });
      },
      (reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : String(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [courseId]);

  if (!session || session.pages.length === 0) {
    return (
      <Screen>
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        {!session && !error && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
        {session && <ThemedText themeColor="textSecondary">{t('gym.nothing')}</ThemedText>}
        <Button title={t('common.back')} variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <PracticeSession
      pages={session.pages}
      lessonOf={(itemId) => session.lessonOf.get(itemId)}
      lang={session.data.lang}
      targetLang={session.data.targetLang}
      calm={session.data.study}
      courseId={courseId}
      resultTitle={t('gym.done')}
      resultText={t('gym.text')}
      // Nothing to record: the Gym can be done again at any time.
      onFinished={() => undefined}
      resultFooter={<Button title={t('common.continue')} tone="success" onPress={() => router.back()} enterKey />}
      onClose={() => router.back()}
    />
  );
}
