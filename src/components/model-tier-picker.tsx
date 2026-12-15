import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ModelOption, ModelTier, TierModels } from '@/lib/ai';
import { useT } from '@/lib/i18n';

/**
 * The models of one tier on the AI models screen: the standard and each
 * allowed model as a radio row, with its price and the learner's own calls
 * and average cost per call.
 */
export function ModelTierPicker({
  tier,
  models,
  choose,
}: {
  tier: ModelTier;
  models: TierModels;
  /** Saves the choice (null = standard); the list shows it at once, and the old one again on failure. */
  choose: (id: string | null) => Promise<void>;
}) {
  const theme = useTheme();
  const { t } = useT();
  // Shown at once; the list reloads after saving.
  const [picked, setPicked] = useState<string | null>(models.chosen);
  const [error, setError] = useState<string | null>(null);

  async function pick(id: string | null) {
    const before = picked;
    setPicked(id);
    setError(null);
    try {
      await choose(id);
    } catch (reason) {
      setPicked(before);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <View style={styles.section}>
      <ThemedText style={styles.title}>{t(tier === 'light' ? 'models.light' : 'models.plan')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t(tier === 'light' ? 'models.lightHint' : 'models.planHint')}
      </ThemedText>
      <ModelRow
        model={models.standard}
        label={t('models.standard', { name: models.standard.name })}
        selected={picked === null}
        onPress={() => pick(null)}
      />
      {models.models.map((model) => (
        <ModelRow
          key={model.id}
          model={model}
          label={model.name}
          selected={picked === model.id}
          onPress={() => pick(model.id)}
        />
      ))}
      {models.models.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('models.none')}
        </ThemedText>
      )}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </View>
  );
}

function ModelRow({
  model,
  label,
  selected,
  onPress,
}: {
  model: ModelOption;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useT();
  const details = [
    model.inputPerM !== null &&
      model.outputPerM !== null &&
      t('models.price', { input: dollars(model.inputPerM), output: dollars(model.outputPerM) }),
    model.calls > 0 &&
      (model.avgCost !== null
        ? t('models.used', { n: model.calls, cost: cents(model.avgCost) })
        : t('models.usedNoCost', { n: model.calls })),
    model.failed > 0 && t('models.failed', { n: model.failed }),
  ].filter(Boolean);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView
        type={selected ? 'tintSoft' : 'backgroundElement'}
        style={[styles.row, { borderColor: selected ? theme.tint : 'transparent' }]}>
        <View style={[styles.radio, { borderColor: selected ? theme.tint : theme.textSecondary }]}>
          {selected && <View style={[styles.dot, { backgroundColor: theme.tint }]} />}
        </View>
        <View style={styles.grow}>
          <ThemedText style={styles.name}>{label}</ThemedText>
          {details.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              {details.join(' · ')}
            </ThemedText>
          )}
        </View>
      </ThemedView>
    </Pressable>
  );
}

/** "$0.15" per million tokens; small prices keep three decimals. */
function dollars(perM: number): string {
  return `$${perM < 1 ? perM.toFixed(3).replace(/0$/, '') : perM.toFixed(2)}`;
}

/** The average cost of one call in US cents: "0.16 ¢". */
function cents(usd: number): string {
  const value = usd * 100;
  return `${value < 1 ? value.toFixed(2) : value.toFixed(1)} ¢`;
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two, marginTop: Spacing.two },
  title: { fontSize: 18, lineHeight: 26, fontWeight: 700 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
    padding: Spacing.three,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  grow: { flex: 1, gap: 2 },
  name: { fontWeight: 600 },
  pressed: { opacity: 0.7 },
});
