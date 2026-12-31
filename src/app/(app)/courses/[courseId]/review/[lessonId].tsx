import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { PracticeSession } from '@/components/session/practice-session';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { loadReviewData, markReviewDone, type ReviewData } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import type { FlowPage } from '@/lib/lesson-flow';
import { reviewStopRun } from '@/lib/lesson-run';

type Session = { data: ReviewData; pages: FlowPage[]; lessonOf: Map<string, string | null> };

/**
 * A review stop of the course path (after every third lesson): exercises on
 * the weakest items of all lessons so far, made from questions already
 * written for them, so no AI is needed. Full screen, like a lesson.
 * `lessonId` is the lesson the stop follows.
 */
export default function ReviewStopScreen() {
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadReviewData(courseId, lessonId).then(
      (data) => {
        if (!active) return;
        setSession({ data, ...reviewStopRun(data) });
      },
      (reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : String(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [courseId, lessonId]);

  if (!session || session.pages.length === 0) {
    return (
      <Screen>
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        {!session && !error && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
        {session && <ThemedText themeColor="textSecondary">{t('stop.nothing')}</ThemedText>}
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
      resultTitle={t('stop.done')}
      resultText={t('stop.text')}
      onFinished={() => markReviewDone(lessonId).catch((reason: unknown) => setError(String(reason)))}
      resultFooter={
        <>
          {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
          <Button title={t('common.continue')} tone="success" onPress={() => router.back()} enterKey />
        </>
      }
      onClose={() => router.back()}
    />
  );
}
