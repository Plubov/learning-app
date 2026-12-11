import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { isItemKind, ItemForm, type ItemValues } from '@/components/item-form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { describeDbError } from '@/lib/db-errors';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

export default function EditItemScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const theme = useTheme();
  const { t } = useT();

  const load = useCallback(
    () => supabase.from('items').select('kind, term, meaning, notes, deck:decks(subject)').eq('id', itemId).single(),
    [itemId],
  );
  const { data: item, error } = useFocusQuery(load);

  async function save(values: ItemValues): Promise<string | null> {
    const { error } = await supabase.from('items').update(values).eq('id', itemId);
    if (error) {
      return describeDbError(error, t('item.duplicate', { term: values.term }));
    }
    router.back();
    return null;
  }

  return (
    <Screen>
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {item && item.deck?.subject !== 'language' && <Stack.Screen options={{ title: t('title.editCard') }} />}
      {item && (
        <ItemForm
          initial={{
            kind: isItemKind(item.kind) ? item.kind : 'vocab',
            term: item.term,
            meaning: item.meaning,
            notes: item.notes,
          }}
          submitTitle={t('item.saveChanges')}
          onSubmit={save}
          oneWay={item.deck?.subject !== 'language'}
        />
      )}
    </Screen>
  );
}
