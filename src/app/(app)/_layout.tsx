import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { AchievementOverlay } from '@/components/achievements';
import { FloatingTabBarHost } from '@/components/floating-tab-bar';
import { startOutbox } from '@/lib/review-outbox';
import { useT } from '@/lib/i18n';

/**
 * Layout for every screen that needs a logged-in user. The tabs (Stats,
 * Home, Courses & decks, Focus) are the bottom of the stack; every other
 * screen is pushed above them. The floating tab bar stays on top of all of
 * them, except during lessons, reviews and the focus timer.
 */
export default function AppLayout() {
  const { t } = useT();
  // Flashcard ratings made offline are sent from here on, whatever screen is open.
  useEffect(startOutbox, []);

  // Titles of dynamic screens (deck, course, lesson, project) are set inside the screens.
  return (
    <FloatingTabBarHost>
      {/* Header bars have no line below them: the page is one white sheet. */}
      <Stack screenOptions={{ headerShadowVisible: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
        <Stack.Screen name="review" options={{ title: t('course.flashcards') }} />
      {/* The daily session: a header during the flashcards; the lesson part hides it (full screen). */}
      <Stack.Screen name="daily" options={{ title: t('daily.title') }} />
        <Stack.Screen name="voices" options={{ title: '' }} />
        <Stack.Screen name="ai-models" options={{ title: t('models.title') }} />
        <Stack.Screen name="ai-costs" options={{ title: t('costs.title') }} />
        <Stack.Screen name="challenges" options={{ title: t('challenge.title') }} />
        <Stack.Screen name="decks/new" options={{ title: t('title.newDeck') }} />
        <Stack.Screen name="decks/[deckId]/index" options={{ title: '' }} />
        <Stack.Screen name="decks/[deckId]/import" options={{ title: t('title.import') }} />
        <Stack.Screen name="decks/[deckId]/items/new" options={{ title: t('title.addWord') }} />
        <Stack.Screen name="decks/[deckId]/items/[itemId]" options={{ title: t('title.editWord') }} />
        <Stack.Screen name="courses/new" options={{ title: t('title.newCourse') }} />
        <Stack.Screen name="courses/[courseId]/index" options={{ title: '' }} />
        <Stack.Screen name="courses/[courseId]/chat" options={{ title: t('title.tutor') }} />
        <Stack.Screen name="courses/[courseId]/materials" options={{ title: t('title.material') }} />
        <Stack.Screen name="courses/[courseId]/homework/index" options={{ title: t('title.homework') }} />
        <Stack.Screen name="courses/[courseId]/homework/new" options={{ title: t('title.checkSolution') }} />
        <Stack.Screen
          name="courses/[courseId]/homework/[homeworkId]"
          options={{ title: t('title.result') }}
        />
        <Stack.Screen name="courses/[courseId]/lessons/[lessonId]" options={{ title: '' }} />
        {/* A review stop is a full-screen session, like a lesson's. */}
        <Stack.Screen name="courses/[courseId]/review/[lessonId]" options={{ headerShown: false }} />
        <Stack.Screen name="courses/[courseId]/skills" options={{ title: t('skills.editTitle') }} />
        <Stack.Screen name="courses/[courseId]/gym" options={{ headerShown: false }} />
        <Stack.Screen name="projects/new" options={{ title: '' }} />
        <Stack.Screen name="projects/[courseId]/index" options={{ title: '' }} />
        <Stack.Screen name="projects/[courseId]/settings" options={{ title: '' }} />
        <Stack.Screen name="projects/[courseId]/goal" options={{ title: t('project.goalTitle') }} />
        <Stack.Screen name="milestones/[milestoneId]" options={{ title: t('milestone.title') }} />
        <Stack.Screen name="activities/[activityId]" options={{ title: t('activity.title') }} />
        <Stack.Screen name="continue/[courseId]" options={{ title: t('continue.title') }} />
        {/* A long exercise session: full screen, with a header only during its flashcards. */}
        <Stack.Screen name="long-session/[courseId]" options={{ headerShown: false, title: t('course.flashcards') }} />
        {/* The running timer is a full-screen session, like a lesson. */}
        <Stack.Screen name="timer/[courseId]" options={{ headerShown: false }} />
      </Stack>
      {/* Newly unlocked achievements are celebrated over every screen. */}
      <AchievementOverlay />
    </FloatingTabBarHost>
  );
}
