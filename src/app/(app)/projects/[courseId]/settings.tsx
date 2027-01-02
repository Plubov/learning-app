import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { GoalStepper } from '@/components/goal-stepper';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import {
  deleteProject,
  loadFocusProject,
  updateFocusSettings,
  type FocusProject,
} from '@/lib/focus-data';
import type { TimeGoal } from '@/lib/focus';
import { useT } from '@/lib/i18n';

/**
 * Settings of a course or project: its time goal, per day or per week; for a plain
 * project also its name, and deleting it. Every change is saved at once.
 */
export default function ProjectSettingsScreen() {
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
  const { data: loaded, error: loadError } = useFocusQuery(load);

  if (!loaded) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        {loadError ? (
          <ThemedText style={{ color: theme.danger }}>{loadError}</ThemedText>
        ) : (
          <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
        )}
      </Screen>
    );
  }
  return <Settings key={loaded.id} project={loaded} />;
}

function Settings({ project }: { project: FocusProject }) {
  const { t } = useT();
  const theme = useTheme();
  const isProject = project.kind === 'project';
  const [name, setName] = useState(project.title);
  const [savedName, setSavedName] = useState(project.title);
  const [goal, setGoal] = useState(project.goal);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // A pending "really delete?" question goes away after a while.
  useEffect(() => {
    if (!confirmDelete) return;
    const timer = setTimeout(() => setConfirmDelete(false), 8000);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  /** Saves a change; on failure the screen goes back to the previous value. */
  function save(change: Parameters<typeof updateFocusSettings>[1], undo: () => void) {
    setError(null);
    updateFocusSettings(project.id, change).catch((reason: unknown) => {
      undo();
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  function changeGoal(next: TimeGoal | null) {
    const previous = goal;
    setGoal(next);
    save({ timeGoal: next }, () => setGoal(previous));
  }

  function saveName() {
    const previous = savedName;
    setSavedName(name.trim());
    save({ name }, () => setSavedName(previous));
  }

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      await deleteProject(project.id);
      // Back past the deleted project's page, if it was opened from there.
      router.dismissTo('/focus');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setDeleting(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: isProject ? t('project.settings') : project.title }} />

      {isProject && (
        <>
          <TextField label={t('project.name')} value={name} onChangeText={setName} maxLength={120} />
          {name.trim() !== '' && name.trim() !== savedName && (
            <Button title={t('project.saveName')} variant="secondary" onPress={saveName} />
          )}
        </>
      )}

      <ThemedText type="smallBold">{t('project.timeGoal')}</ThemedText>
      <GoalStepper goal={goal} onChange={changeGoal} />
      <ThemedText type="small" themeColor="textSecondary">
        {t(isProject ? 'project.timeGoalHintProject' : 'project.timeGoalHint')}
      </ThemedText>

      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}

      {isProject && (
        <View style={styles.danger}>
          {confirmDelete ? (
            <>
              <ThemedText>{t('project.deleteConfirm', { name: savedName })}</ThemedText>
              <Button title={t('project.deleteYes')} tone="danger" onPress={remove} busy={deleting} />
              <Button title={t('common.back')} variant="secondary" onPress={() => setConfirmDelete(false)} />
            </>
          ) : (
            <Button title={t('project.delete')} variant="secondary" onPress={() => setConfirmDelete(true)} />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  danger: { marginTop: Spacing.four, gap: Spacing.two },
});
