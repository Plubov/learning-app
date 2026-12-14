import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FontFamily, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';

const MINUTE = 60_000;

/** One suggestion: a milestone (no estimate) or an activity. */
export type Suggestion = { title: string; estimateMinutes: number | null };

type Props = {
  /** The button's text, e.g. "✨ Suggest milestones". */
  label: string;
  /** Asks the AI; one call per press. */
  suggest: () => Promise<Suggestion[]>;
  /** Adds the suggestions the learner kept, in order, with their edited titles. */
  add: (kept: Suggestion[]) => Promise<void>;
};

/**
 * "✨ Suggest …": asks the AI for a draft, shown as a list in which each
 * suggestion can be ticked off (all are kept at first) and its title
 * changed. Nothing is saved until "Add". The draft can be thrown away or
 * asked for again.
 */
export function SuggestionDraft({ label, suggest, add }: Props) {
  const theme = useTheme();
  const { t } = useT();
  const [draft, setDraft] = useState<(Suggestion & { kept: boolean })[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kept = draft?.filter((s) => s.kept && s.title.trim() !== '') ?? [];

  async function ask() {
    setLoading(true);
    setError(null);
    try {
      const suggestions = await suggest();
      setDraft(suggestions.map((s) => ({ ...s, kept: true })));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }

  async function addKept() {
    setAdding(true);
    setError(null);
    try {
      await add(kept.map(({ title, estimateMinutes }) => ({ title, estimateMinutes })));
      setDraft(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setAdding(false);
    }
  }

  const change = (index: number, patch: Partial<Suggestion & { kept: boolean }>) =>
    setDraft((now) => now && now.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  if (!draft) {
    return (
      <>
        <Button title={label} variant="secondary" size="small" onPress={ask} busy={loading} />
        {loading && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t('suggest.thinking')}
          </ThemedText>
        )}
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      </>
    );
  }

  return (
    <ThemedView type="tintSoft" style={styles.card}>
      <ThemedText type="smallBold" style={{ color: theme.tint }}>
        ✨ {t('suggest.title')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('suggest.hint')}
      </ThemedText>
      {draft.map((suggestion, index) => (
        <ThemedView
          key={index}
          type="backgroundElement"
          style={[styles.row, !suggestion.kept && styles.dropped]}>
          <Pressable
            onPress={() => change(index, { kept: !suggestion.kept })}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: suggestion.kept }}
            accessibilityLabel={suggestion.title}
            hitSlop={Spacing.two}
            style={[
              styles.box,
              { borderColor: suggestion.kept ? theme.tint : theme.textSecondary },
              suggestion.kept && { backgroundColor: theme.tint },
            ]}>
            {suggestion.kept && <ThemedText style={[styles.tick, { color: theme.onTint }]}>✓</ThemedText>}
          </Pressable>
          <View style={styles.grow}>
            <TextInput
              value={suggestion.title}
              onChangeText={(title) => change(index, { title })}
              editable={suggestion.kept}
              multiline
              maxLength={200}
              accessibilityLabel={t('suggest.editTitle')}
              style={[styles.input, { color: theme.text, fontFamily: FontFamily.regular }]}
            />
            {suggestion.estimateMinutes !== null && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('activity.estimate', { time: formatDuration(suggestion.estimateMinutes * MINUTE) })}
              </ThemedText>
            )}
          </View>
        </ThemedView>
      ))}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button
        title={t('suggest.add', { n: kept.length })}
        onPress={addKept}
        busy={adding}
        disabled={kept.length === 0}
      />
      <View style={styles.links}>
        <Pressable onPress={ask} disabled={loading} accessibilityRole="button" hitSlop={Spacing.two}>
          <ThemedText type="small" themeColor="textSecondary">
            {loading ? t('suggest.thinking') : `↻ ${t('suggest.again')}`}
          </ThemedText>
        </Pressable>
        <Pressable onPress={() => setDraft(null)} accessibilityRole="button" hitSlop={Spacing.two}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('suggest.discard')}
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    borderRadius: Radius.card,
    padding: Spacing.two,
  },
  dropped: { opacity: 0.5 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  tick: { fontSize: 14, lineHeight: 18, fontWeight: 700 },
  grow: { flex: 1, gap: 2 },
  input: { fontSize: 16, lineHeight: 22, padding: 0 },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: Spacing.one },
});
