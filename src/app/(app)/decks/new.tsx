import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { OptionCard } from '@/components/session/option-card';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { cleanText } from '@/lib/text';
import { useT } from '@/lib/i18n';

/** What a deck made by hand holds: Korean words (both ways) or questions of any other subject (one way). */
type DeckType = 'korean' | 'other';

export default function NewDeckScreen() {
  const theme = useTheme();
  const { t } = useT();
  const [type, setType] = useState<DeckType>('korean');
  const [name, setName] = useState(() => t('newDeck.defaultName'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(next: DeckType) {
    setType(next);
    // The suggested name follows the choice until the learner types their own.
    if (name === t('newDeck.defaultName') || name === t('newDeck.defaultOther')) {
      setName(t(next === 'korean' ? 'newDeck.defaultName' : 'newDeck.defaultOther'));
    }
  }

  async function create() {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase
      .from('decks')
      .insert(
        type === 'korean'
          ? { name: cleanText(name), subject: 'language', target_lang: 'ko' }
          : { name: cleanText(name), subject: 'general', target_lang: null },
      )
      .select('id')
      .single();
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    // Replace, so "back" from the new deck goes to the deck list, not this form.
    router.replace(`/decks/${data.id}`);
  }

  return (
    <Screen>
      <View style={styles.choices}>
        <OptionCard
          label={t('newDeck.korean')}
          marker="한"
          state={type === 'korean' ? 'selected' : 'idle'}
          onPress={() => choose('korean')}
        />
        <OptionCard
          label={t('newDeck.other')}
          marker="?"
          state={type === 'other' ? 'selected' : 'idle'}
          onPress={() => choose('other')}
        />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t(type === 'korean' ? 'newDeck.koreanHint' : 'newDeck.otherHint')}
      </ThemedText>
      <TextField label={t('newDeck.name')} value={name} onChangeText={setName} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button title={t('newDeck.create')} onPress={create} disabled={cleanText(name) === ''} busy={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { gap: Spacing.two },
});
