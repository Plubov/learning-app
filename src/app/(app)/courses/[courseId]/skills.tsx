import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { suggestSkills } from '@/lib/ai';
import { loadCourseSkills, saveCourseSkills } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { cleanSkills, MAX_SKILLS, SKILL_NAME_MAX, skillsProblem, type SkillDraft } from '@/lib/skills';

/** `key` keeps each text field with its row while rows are removed. */
type Row = SkillDraft & { key: number };

const PROBLEMS = { few: 'skills.few', many: 'skills.many', same: 'skills.same' } as const;

/**
 * Editing the areas of a course's spider chart. The first time AI suggests
 * them; the learner renames, removes and adds what matters to them, and can
 * ask for more. Nothing is stored until "Save"; the items are then sorted
 * into the areas from the course page.
 */
export default function CourseSkillsScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { t } = useT();
  const theme = useTheme();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextKey = useRef(0);
  const asked = useRef(false); // the first suggestions are asked for once

  const toRow = useCallback((skill: SkillDraft): Row => ({ ...skill, key: nextKey.current++ }), []);

  const suggest = useCallback(
    async (existing: string[]) => {
      setAsking(true);
      setError(null);
      try {
        const names = await suggestSkills(courseId, existing);
        const added = names.map((name) => toRow({ id: null, name }));
        setRows((now) => [...(now ?? []).filter((row) => row.name.trim() !== ''), ...added].slice(0, MAX_SKILLS));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        setAsking(false);
      }
    },
    [courseId, toRow],
  );

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    loadCourseSkills(courseId).then(
      ({ values }) => {
        setRows(values.map(({ id, name }) => toRow({ id, name })));
        if (values.length === 0) void suggest([]);
      },
      (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)),
    );
  }, [courseId, suggest, toRow]);

  async function save() {
    if (!rows) return;
    setSaving(true);
    setError(null);
    try {
      await saveCourseSkills(courseId, cleanSkills(rows));
      router.dismissTo(`/courses/${courseId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setSaving(false);
    }
  }

  const problem = rows ? skillsProblem(rows) : null;
  const full = (rows?.length ?? 0) >= MAX_SKILLS;
  return (
    <Screen>
      <Stack.Screen options={{ title: t('skills.editTitle') }} />
      <ThemedText themeColor="textSecondary">{t('skills.editHint')}</ThemedText>
      {rows?.map((row) => (
        <View key={row.key} style={styles.row}>
          <View style={styles.grow}>
            <TextField
              value={row.name}
              onChangeText={(name) =>
                setRows((now) => now && now.map((r) => (r.key === row.key ? { ...r, name } : r)))
              }
              maxLength={SKILL_NAME_MAX}
              placeholder={t('skills.placeholder')}
              accessibilityLabel={t('skills.placeholder')}
            />
          </View>
          <Pressable
            onPress={() => setRows((now) => now && now.filter((r) => r.key !== row.key))}
            accessibilityRole="button"
            accessibilityLabel={t('skills.remove', { name: row.name })}
            hitSlop={Spacing.two}
            style={styles.remove}>
            <ThemedText themeColor="textSecondary">✕</ThemedText>
          </Pressable>
        </View>
      ))}
      {(asking || (!rows && !error)) && (
        <ThemedText type="small" themeColor="textSecondary">
          {t(asking ? 'suggest.thinking' : 'common.loading')}
        </ThemedText>
      )}
      {rows && !full && (
        <>
          <Button
            title={t('skills.add')}
            variant="secondary"
            onPress={() => setRows([...rows, toRow({ id: null, name: '' })])}
          />
          <Button
            title={`✨ ${t('skills.suggest')}`}
            variant="secondary"
            busy={asking}
            onPress={() => suggest(cleanSkills(rows).map((row) => row.name))}
          />
        </>
      )}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {rows && problem && !asking && (
        <ThemedText type="small" themeColor="textSecondary">
          {t(PROBLEMS[problem])}
        </ThemedText>
      )}
      <Button
        title={t('skills.save')}
        onPress={save}
        busy={saving}
        disabled={!rows || problem !== null || asking}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
