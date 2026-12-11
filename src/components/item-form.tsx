import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { KoreanTextField } from '@/components/korean-text-field';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cleanOptionalText, cleanText } from '@/lib/text';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';

export type ItemKind = 'vocab' | 'grammar' | 'fact' | 'concept' | 'method';

const ITEM_KINDS: readonly ItemKind[] = ['vocab', 'grammar', 'fact', 'concept', 'method'];

export function isItemKind(value: string): value is ItemKind {
  return (ITEM_KINDS as readonly string[]).includes(value);
}

/** Form values after cleaning: NFC-normalised, trimmed, empty notes = null. */
export type ItemValues = {
  kind: ItemKind;
  term: string;
  meaning: string;
  notes: string | null;
};

type ItemFormProps = {
  initial?: ItemValues;
  submitTitle: string;
  /** Saves the values; resolves to an error message, or null on success. */
  onSubmit: (values: ItemValues) => Promise<string | null>;
  /** Empty the form after a successful save (for adding several words). */
  clearOnSuccess?: boolean;
  /**
   * A deck that is not a language: one-way cards, so the form asks for a
   * question (front) and its answer (back) instead of a Korean word.
   */
  oneWay?: boolean;
};

const KINDS: { value: ItemKind; label: TextKey }[] = [
  { value: 'vocab', label: 'item.word' },
  { value: 'grammar', label: 'item.grammar' },
];

export function ItemForm({ initial, submitTitle, onSubmit, clearOnSuccess, oneWay }: ItemFormProps) {
  const theme = useTheme();
  const { t } = useT();
  const [kind, setKind] = useState<ItemKind>(initial?.kind ?? (oneWay ? 'fact' : 'vocab'));
  const [term, setTerm] = useState(initial?.term ?? '');
  const [meaning, setMeaning] = useState(initial?.meaning ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  const values: ItemValues = {
    kind,
    term: cleanText(term),
    meaning: cleanText(meaning),
    notes: cleanOptionalText(notes),
  };
  const canSubmit = values.term !== '' && values.meaning !== '' && !busy;

  async function submit() {
    setBusy(true);
    setMessage(null);
    const error = await onSubmit(values);
    setBusy(false);
    if (error) {
      setMessage({ kind: 'error', text: error });
    } else if (clearOnSuccess) {
      setMessage({ kind: 'info', text: t('item.saved', { term: values.term }) });
      setTerm('');
      setMeaning('');
      setNotes('');
    }
  }

  return (
    <View style={styles.form}>
      {oneWay ? (
        <>
          <TextField
            label={t('item.question')}
            placeholder={t('item.questionExample')}
            value={term}
            onChangeText={setTerm}
            multiline
          />
          <TextField
            label={t('item.answer')}
            placeholder={t('item.answerExample')}
            value={meaning}
            onChangeText={setMeaning}
            multiline
          />
        </>
      ) : (
        <>
          <View style={styles.kindRow}>
            {KINDS.map((option) => {
              const selected = option.value === kind;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setKind(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[
                    styles.kindOption,
                    { borderColor: theme.border },
                    selected && { backgroundColor: theme.backgroundSelected },
                  ]}>
                  <ThemedText type="small" themeColor={selected ? 'text' : 'textSecondary'}>
                    {t(option.label)}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <KoreanTextField
            label={t(kind === 'vocab' ? 'item.korean' : 'item.grammarPoint')}
            placeholder={kind === 'vocab' ? '사과' : '-아/어요'}
            value={term}
            onChangeText={setTerm}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextField
            label={t('item.meaning')}
            placeholder={t(kind === 'vocab' ? 'item.meaningExample' : 'item.grammarExample')}
            value={meaning}
            onChangeText={setMeaning}
          />
        </>
      )}
      <TextField
        label={t('item.notes')}
        placeholder={t('item.notesPlaceholder')}
        value={notes}
        onChangeText={setNotes}
        multiline
      />

      {message && (
        <ThemedText
          type="small"
          style={{ color: message.kind === 'error' ? theme.danger : theme.textSecondary }}>
          {message.text}
        </ThemedText>
      )}

      <Button title={submitTitle} onPress={submit} disabled={!canSubmit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  kindRow: { flexDirection: 'row', gap: Spacing.two },
  kindOption: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
  },
});
