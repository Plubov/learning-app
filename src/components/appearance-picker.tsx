import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PASTEL_NAMES, PASTELS, Radius, Spacing, type AppearanceMode } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';
import { useT } from '@/lib/i18n';

const MODES: AppearanceMode[] = ['system', 'light', 'dark'];

/**
 * Settings → Appearance: light, dark or like the device, and in light mode
 * a pastel background colour, shown as round swatches.
 */
export function AppearancePicker() {
  const theme = useTheme();
  const { t } = useT();
  const { mode, setMode, pastel, setPastel, scheme } = useAppearance();

  return (
    <View style={styles.wrap}>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {MODES.map((option) => {
          const selected = option === mode;
          return (
            <Pressable
              key={option}
              onPress={() => setMode(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: selected ? theme.tint : theme.tintSoft },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="small" style={[styles.chipText, { color: selected ? theme.onTint : theme.tint }]}>
                {t(`settings.mode.${option}`)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {scheme === 'dark' ? t('settings.backgroundDarkHint') : t('settings.background')}
      </ThemedText>
      <View style={[styles.swatches, scheme === 'dark' && styles.inactive]} accessibilityRole="radiogroup">
        {PASTEL_NAMES.map((name) => {
          const selected = name === pastel;
          return (
            <Pressable
              key={name}
              onPress={() => setPastel(name)}
              disabled={scheme === 'dark'}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: scheme === 'dark' }}
              accessibilityLabel={t(`pastel.${name}`)}
              style={({ pressed }) => [styles.swatchItem, pressed && styles.pressed]}>
              <View
                style={[
                  styles.swatch,
                  { borderColor: selected ? theme.tint : theme.border },
                  selected && styles.swatchSelected,
                ]}>
                {/* Page colour with a dot of the patch colour, like the background itself. */}
                <View style={[styles.swatchFill, { backgroundColor: PASTELS[name].background }]}>
                  <View style={[styles.swatchDot, { backgroundColor: PASTELS[name].accent }]} />
                </View>
              </View>
              <ThemedText type="small" themeColor={selected ? 'tint' : 'textSecondary'} style={styles.swatchLabel}>
                {t(`pastel.${name}`)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const SWATCH = 48;

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three, borderRadius: Radius.control },
  chipText: { fontWeight: 600 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  swatchItem: { alignItems: 'center', gap: Spacing.one, width: SWATCH + Spacing.three },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2, borderWidth: 2, padding: 3 },
  swatchSelected: { borderWidth: 3 },
  swatchFill: { flex: 1, borderRadius: SWATCH / 2, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 4 },
  swatchDot: { width: 14, height: 14, borderRadius: 7 },
  swatchLabel: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
  inactive: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
