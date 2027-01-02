import { Link, router } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { CourseCarousel } from '@/components/course-carousel';
import { ListRows } from '@/components/list-rows';
import { Screen } from '@/components/screen';
import { ScreenTop } from '@/components/screen-top';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { loadHomeCourses, updateDeck } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

/**
 * The Courses tab: every learning course as a big slide with its next
 * lesson (swipe between them, see CourseCarousel), then the word decks with their switches (priority, in the
 * daily reviews or paused). Plain projects of the focus timer are not here;
 * they are in the Focus tab.
 */
export default function CoursesScreen() {
  const theme = useTheme();
  const { t } = useT();

  // Increased after a deck's switch was changed: decks and courses depend on it.
  const [reload, setReload] = useState(0);
  const [deckError, setDeckError] = useState<string | null>(null);

  const loadDecks = useCallback(
    () =>
      supabase
        .from('decks')
        .select('id, name, active, priority, items(count)')
        .is('removed_at', null)
        .order('priority', { ascending: false })
        .order('created_at'),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reload],
  );
  const { data: decks, error } = useFocusQuery(loadDecks);

  const loadCourses = useCallback(
    () =>
      loadHomeCourses().then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reload],
  );
  const { data: courses, error: coursesError } = useFocusQuery(loadCourses);

  async function changeDeck(deckId: string, change: { active?: boolean; priority?: boolean }) {
    setDeckError(null);
    try {
      await updateDeck(deckId, change);
    } catch (reason) {
      setDeckError(reason instanceof Error ? reason.message : String(reason));
    }
    setReload((n) => n + 1);
  }

  return (
    <Screen top={<ScreenTop title={t('tabs.library')} />}>
      {(error ?? coursesError ?? deckError) && (
        <ThemedText style={{ color: theme.danger }}>{error ?? coursesError ?? deckError}</ThemedText>
      )}

      <Section title={t('home.courses')} href="/courses/new">
        {courses?.length === 0 && (
          <ThemedView type="tintSoft" style={styles.card}>
            <ThemedText style={styles.cardTitle}>{t('home.firstCourse.title')}</ThemedText>
            <ThemedText themeColor="textSecondary">{t('home.firstCourse.text')}</ThemedText>
            <Button title={t('home.firstCourse.button')} onPress={() => router.push('/courses/new')} />
          </ThemedView>
        )}
        {courses && courses.length > 0 && <CourseCarousel courses={courses} />}
      </Section>

      <Section title={t('home.decks')} href="/decks/new">
        {decks?.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {t('home.noDecks')}
          </ThemedText>
        )}
        <ListRows>
        {decks?.map((deck) => (
          // The name opens the deck; the two switches beside it are separate
          // buttons: priority (star) and whether it is in the daily reviews.
          <View key={deck.id} style={[styles.row, !deck.active && styles.paused]}>
            <Link href={`/decks/${deck.id}`} asChild>
              <Pressable accessibilityRole="button" style={styles.grow}>
                <ThemedText style={styles.rowTitle} numberOfLines={1}>
                  {deck.name}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('home.items', { n: deck.items[0]?.count ?? 0 })}
                </ThemedText>
              </Pressable>
            </Link>
            <Pressable
              onPress={() => changeDeck(deck.id, { priority: !deck.priority })}
              accessibilityRole="switch"
              accessibilityState={{ checked: deck.priority }}
              accessibilityLabel={t('deck.priority')}
              style={[styles.switch, { backgroundColor: deck.priority ? theme.accent : theme.tintSoft }]}>
              <AppIcon
                name={deck.priority ? 'star' : 'starOutline'}
                size={20}
                color={deck.priority ? theme.onAccent : theme.text}
              />
            </Pressable>
            <Pressable
              onPress={() => changeDeck(deck.id, { active: !deck.active })}
              accessibilityRole="switch"
              accessibilityState={{ checked: deck.active }}
              accessibilityLabel={t('deck.active')}
              style={[styles.switch, { backgroundColor: deck.active ? theme.accent : theme.tintSoft }]}>
              <AppIcon
                name={deck.active ? 'check' : 'pause'}
                size={20}
                color={deck.active ? theme.onAccent : theme.text}
              />
            </Pressable>
          </View>
        ))}
        </ListRows>
      </Section>
    </Screen>
  );
}

/** A titled group with one small action on the right ("＋ New"), which opens `href`. */
function Section({
  title,
  href,
  children,
}: {
  title: string;
  href: '/courses/new' | '/decks/new';
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <View style={styles.section}>
      <View style={styles.spread}>
        <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
        <Button title={t('common.new')} icon="plus" variant="secondary" size="mini" onPress={() => router.push(href)} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
  cardTitle: { fontSize: 18, lineHeight: 26, fontWeight: 600 },
  section: { gap: Spacing.three },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: 600 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowTitle: { fontSize: 16, lineHeight: 24, fontWeight: 600, flexShrink: 1 },
  switch: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  paused: { opacity: 0.55 },
});
