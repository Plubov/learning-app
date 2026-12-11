import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { ItemForm, type ItemValues } from '@/components/item-form';
import { Screen } from '@/components/screen';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { describeDbError } from '@/lib/db-errors';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

export default function NewItemScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const { t } = useT();
  const loadDeck = useCallback(
    () => supabase.from('decks').select('subject').eq('id', deckId).single(),
    [deckId],
  );
  const { data: deck } = useFocusQuery(loadDeck);

  // The database creates the item's cards (trigger items_create_cards).
  async function save(values: ItemValues): Promise<string | null> {
    const { error } = await supabase.from('items').insert({ deck_id: deckId, ...values });
    return error ? describeDbError(error, t('item.duplicate', { term: values.term })) : null;
  }

  return (
    <Screen>
      {/* The form stays open and clears after saving, to add words in a row. */}
      {deck && deck.subject !== 'language' && <Stack.Screen options={{ title: t('title.addCard') }} />}
      {deck && (
        <ItemForm
          submitTitle={t(deck.subject === 'language' ? 'item.save' : 'item.saveCard')}
          onSubmit={save}
          clearOnSuccess
          oneWay={deck.subject !== 'language'}
        />
      )}
    </Screen>
  );
}
