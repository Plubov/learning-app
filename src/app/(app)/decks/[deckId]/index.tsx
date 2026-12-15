import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AreaPicker } from '@/components/area-picker';
import { Button } from '@/components/button';
import { RemoveButton } from '@/components/remove-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { isArea, type Area } from '@/lib/areas';
import { setDeckArea } from '@/lib/areas-data';
import { removeDeck } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

export default function DeckScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const theme = useTheme();
  const { t } = useT();

  // One request: the deck plus its items, newest first.
  const load = useCallback(
    () =>
      supabase
        .from('decks')
        .select('id, name, subject, new_per_day, items(id, kind, term, meaning)')
        .eq('id', deckId)
        .order('created_at', { referencedTable: 'items', ascending: false })
        .single(),
    [deckId],
  );
  const { data: deck, error } = useFocusQuery(load);

  // Daily limit of new words; shown immediately, saved in the background.
  const [newPerDay, setNewPerDay] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const shownNewPerDay = newPerDay ?? deck?.new_per_day;
  // Outside languages a card has one side to recall: question → answer.
  const oneWay = deck !== null && deck !== undefined && deck.subject !== 'language';

  async function changeNewPerDay(step: number) {
    if (shownNewPerDay === undefined) return;
    const value = Math.min(MAX_NEW_PER_DAY, Math.max(0, shownNewPerDay + step));
    setNewPerDay(value);
    setSaveError(null);
    const { error: updateError } = await supabase
      .from('decks')
      .update({ new_per_day: value })
      .eq('id', deckId);
    if (updateError) setSaveError(updateError.message);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: deck?.name ?? '' }} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}

      <Button
        title={t('deck.study')}
        onPress={() => router.push({ pathname: '/review', params: { deckId } })}
      />
      <Button
        title={t(oneWay ? 'title.addCard' : 'title.addWord')}
        variant="secondary"
        onPress={() => router.push(`/decks/${deckId}/items/new`)}
      />
      {/* The RemNote import reads Korean words; other decks get their cards by hand or from a course. */}
      {deck && !oneWay && (
        <Button
          title={t('title.import')}
          variant="secondary"
          onPress={() => router.push(`/decks/${deckId}/import`)}
        />
      )}

      {shownNewPerDay !== undefined && (
        <View style={styles.setting}>
          <ThemedText style={styles.settingLabel}>{t('deck.newPerDay')}</ThemedText>
          <Pressable
            onPress={() => changeNewPerDay(-STEP)}
            accessibilityRole="button"
            accessibilityLabel={t('deck.fewer')}
            style={[styles.stepper, { borderColor: theme.border }]}>
            <ThemedText>−</ThemedText>
          </Pressable>
          <ThemedText type="smallBold" style={styles.settingValue}>
            {shownNewPerDay}
          </ThemedText>
          <Pressable
            onPress={() => changeNewPerDay(STEP)}
            accessibilityRole="button"
            accessibilityLabel={t('deck.more')}
            style={[styles.stepper, { borderColor: theme.border }]}>
            <ThemedText>+</ThemedText>
          </Pressable>
        </View>
      )}
      {saveError && <ThemedText style={{ color: theme.danger }}>{saveError}</ThemedText>}

      <DeckArea deckId={deckId} />

      {deck && deck.items.length === 0 && (
        <ThemedText themeColor="textSecondary">{t('deck.empty')}</ThemedText>
      )}

      {deck?.items.map((item) => (
        <Link key={item.id} href={`/decks/${deckId}/items/${item.id}`} asChild>
          <Pressable>
            <ThemedView type="backgroundElement" style={styles.row}>
              <View style={styles.texts}>
                <ThemedText style={styles.term}>{item.term}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {item.meaning}
                </ThemedText>
              </View>
              {item.kind === 'grammar' && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('item.grammar')}
                </ThemedText>
              )}
            </ThemedView>
          </Pressable>
        </Link>
      ))}

      {deck && (
        <RemoveButton
          title={t('remove.deck')}
          explanation={t('remove.deckHint')}
          onRemove={async () => {
            await removeDeck(deckId);
            router.dismissTo('/courses');
          }}
        />
      )}
    </Screen>
  );
}

/**
 * The deck's area of life, for the spider chart on Stats. Only for decks
 * without a course: a course's deck counts for the course's area, chosen in
 * the course's settings.
 */
function DeckArea({ deckId }: { deckId: string }) {
  const theme = useTheme();
  const load = useCallback(async () => {
    const [deck, courses] = await Promise.all([
      supabase.from('decks').select('area').eq('id', deckId).single(),
      supabase.from('courses').select('id').eq('deck_id', deckId).limit(1),
    ]);
    const error = deck.error ?? courses.error;
    if (error) return { data: null, error };
    return {
      data: { area: isArea(deck.data?.area) ? deck.data.area : null, ofCourse: (courses.data ?? []).length > 0 },
      error: null,
    };
  }, [deckId]);
  const { data } = useFocusQuery(load);
  const [area, setArea] = useState<Area | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  if (!data || data.ofCourse) return null;
  const shown = area === undefined ? data.area : area;

  function change(next: Area | null) {
    const previous = shown;
    setArea(next);
    setError(null);
    setDeckArea(deckId, next).catch((reason: unknown) => {
      setArea(previous);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  return (
    <>
      <AreaPicker value={shown} onChange={change} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </>
  );
}

const STEP = 5;
const MAX_NEW_PER_DAY = 100;

const styles = StyleSheet.create({
  setting: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  settingLabel: { flex: 1 },
  settingValue: { minWidth: 32, textAlign: 'center' },
  stepper: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  texts: { flex: 1, gap: Spacing.half },
  term: { fontSize: 20, lineHeight: 28 },
});
