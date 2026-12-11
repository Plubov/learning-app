import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  Colors,
  FontFamily,
  isHexColor,
  overridesSnippet,
  Radius,
  Spacing,
  type ThemeColor,
} from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';

const RADII = Object.keys(Radius) as (keyof typeof Radius)[];
const COLOR_KEYS: ThemeColor[] = [
  'tint',
  'hero',
  'background',
  'backgroundElement',
  'text',
  'textSecondary',
  'success',
  'danger',
  'flashcards',
];

/**
 * Development only (Settings and /dev-preview): try out corner radii, the
 * card shadow and colours while the app runs. The values stay on this
 * device; "Send values" shares the changed ones as text, to paste into the
 * Claude app, which writes them into constants/theme.ts.
 *
 * Live: buttons, answer cards, word tiles, white cards and their shadow,
 * the feedback panel, result boxes and every colour. Screens that set their
 * own corner radius keep it until the value is written into the theme.
 * Texts are English only, as this is a tool, not part of the app.
 */
export function DesignPanel() {
  const theme = useTheme();
  const tokens = useTokens();
  const { overrides, setOverrides, scheme } = useAppearance();
  const snippet = overridesSnippet(overrides, scheme);

  const setRadius = (key: keyof typeof Radius, value: number) =>
    setOverrides({ ...overrides, radius: { ...overrides.radius, [key]: Math.max(0, Math.min(40, value)) } });
  const setShadow = (value: number) => setOverrides({ ...overrides, shadow: Math.max(0, Math.min(30, value)) });
  const setColor = (key: ThemeColor, value: string) =>
    setOverrides({ ...overrides, colors: { ...overrides.colors, [key]: value } });

  return (
    <ThemedView type="backgroundElement" style={[styles.panel, { borderRadius: tokens.radius.card }]}>
      <ThemedText style={styles.title}>🎨 Design panel</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Development only. Changes show right away and stay on this device.
      </ThemedText>

      <ThemedText style={styles.section}>Corner radius</ThemedText>
      {RADII.map((key) => (
        <Stepper key={key} label={key} value={tokens.radius[key]} step={2} onChange={(v) => setRadius(key, v)} />
      ))}

      <ThemedText style={styles.section}>Card shadow</ThemedText>
      <Stepper label="strength %" value={tokens.shadow} step={1} onChange={setShadow} />

      <ThemedText style={styles.section}>Colours ({scheme} mode)</ThemedText>
      {COLOR_KEYS.map((key) => {
        const typed = overrides.colors?.[key];
        const shown = typed ?? theme[key];
        const invalid = typed !== undefined && !isHexColor(typed);
        return (
          <View key={key} style={styles.row}>
            <View style={[styles.swatch, { backgroundColor: theme[key], borderColor: theme.border }]} />
            <ThemedText type="small" style={styles.label}>
              {key}
            </ThemedText>
            <TextInput
              value={shown}
              onChangeText={(value) => setColor(key, value)}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={Colors[scheme][key]}
              accessibilityLabel={`${key} colour`}
              style={[
                styles.hex,
                { color: theme.text, borderColor: invalid ? theme.danger : theme.border },
              ]}
            />
          </View>
        );
      })}

      <View style={styles.actions}>
        <Button
          title="Send values"
          onPress={() => Share.share({ message: snippet || 'Design panel: nothing changed.' }).catch(() => {})}
          disabled={!snippet}
        />
        <Button title="Reset" variant="secondary" onPress={() => setOverrides({})} />
      </View>
      {snippet !== '' && (
        <ThemedText selectable type="small" themeColor="textSecondary" style={styles.snippet}>
          {snippet}
        </ThemedText>
      )}
    </ThemedView>
  );
}

function Stepper({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <ThemedText type="small" style={styles.label}>
        {label}
      </ThemedText>
      {(['−', '+'] as const).map((sign) => (
        <Pressable
          key={sign}
          onPress={() => onChange(value + (sign === '+' ? step : -step))}
          accessibilityRole="button"
          accessibilityLabel={`${label} ${sign === '+' ? 'more' : 'less'}`}
          style={({ pressed }) => [styles.step, { backgroundColor: theme.tintSoft }, pressed && styles.pressed]}>
          <ThemedText style={[styles.stepText, { color: theme.tint }]}>{sign}</ThemedText>
        </Pressable>
      ))}
      <ThemedText style={styles.value}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three, gap: Spacing.two },
  title: { fontSize: 18, lineHeight: 26, fontWeight: 600 },
  section: { fontWeight: 600, marginTop: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1 },
  step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, lineHeight: 24, fontWeight: 600 },
  value: { width: 36, textAlign: 'right', fontWeight: 600 },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 1 },
  hex: {
    width: 110,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  actions: { gap: Spacing.two, marginTop: Spacing.two },
  snippet: { fontFamily: FontFamily.regular },
  pressed: { opacity: 0.7 },
});
