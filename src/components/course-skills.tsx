import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SkillRadar } from '@/components/skill-radar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { sortSkills } from '@/lib/ai';
import { loadCourseSkills } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { isOnline } from '@/lib/network';

/** Most AI calls to sort items in one go (each sorts up to 100). */
const MAX_ROUNDS = 6;

/**
 * "Your strengths" on the course page: the spider chart of the course's
 * areas, with a link to edit them; before there are any, an invitation to
 * let AI suggest some. Items that have no area yet (a new lesson, words
 * added, areas just changed) are sorted in by AI when the page is shown,
 * once per number of waiting items, so a failure is not repeated endlessly.
 */
export function CourseSkills({ courseId }: { courseId: string }) {
  const theme = useTheme();
  const { t } = useT();
  const [reload, setReload] = useState(0);
  const load = useCallback(
    () =>
      loadCourseSkills(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseId, reload],
  );
  const { data } = useFocusQuery(load);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const triedWith = useRef(0);
  const hasSkills = (data?.values.length ?? 0) > 0;
  const unsorted = hasSkills ? (data?.unsorted ?? 0) : 0;

  const sort = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      let before = Infinity;
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const left = await sortSkills(courseId);
        if (left <= 0 || left >= before) break;
        before = left;
      }
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setReload((n) => n + 1);
    }
  }, [courseId]);

  useEffect(() => {
    if (unsorted === 0) {
      triedWith.current = 0;
      return;
    }
    if (triedWith.current === unsorted || running.current || !isOnline()) return;
    triedWith.current = unsorted;
    void sort();
  }, [unsorted, sort]);

  // Extra information: while loading, or without a connection, it is left out.
  if (!data) return null;
  const edit = () => router.push(`/courses/${courseId}/skills`);

  if (!hasSkills) {
    return (
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{t('skills.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('skills.intro')}
        </ThemedText>
        <Button title={t('skills.start')} variant="secondary" onPress={edit} />
      </ThemedView>
    );
  }
  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <ThemedText style={styles.title}>{t('skills.title')}</ThemedText>
        <Pressable onPress={edit} accessibilityRole="button" hitSlop={Spacing.two}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            {t('skills.edit')} ›
          </ThemedText>
        </Pressable>
      </View>
      <SkillRadar values={data.values} />
      {unsorted > 0 &&
        (failed ? (
          <Pressable
            onPress={() => {
              setFailed(false);
              void sort();
            }}
            accessibilityRole="button"
            hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              ↻ {t('skills.sortFailed', { n: unsorted })}
            </ThemedText>
          </Pressable>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            {t('skills.sorting', { n: unsorted })}
          </ThemedText>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  block: { gap: Spacing.two },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 18, lineHeight: 26, fontWeight: 700 },
});
