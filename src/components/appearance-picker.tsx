import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  DARK_TONE_NAMES,
  DARK_TONES,
  PASTEL_NAMES,
  PASTELS,
  Radius,
  Spacing,
  type AppearanceMode,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';
import { useT } from '@/lib/i18n';

const MODES: AppearanceMode[] = ['system', 'light', 'dark'];

/**
 * Settings → Appearance: light, dark or like the device, and a background
 * colour for each mode (a pastel for light, a dark tone for dark), shown as
 * round swatches.
 */
export function AppearancePicker() {
  const theme = useTheme();
  const { t } = useT();
  const { mode, setMode, pastel, setPastel, darkTone, setDarkTone, scheme } = useAppearance();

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
        {t('settings.backgroundLight')}
      </ThemedText>
      <Swatches
        names={PASTEL_NAMES}
        selected={pastel}
        onSelect={setPastel}
        colors={(name) => ({ fill: PASTELS[name].background, dot: PASTELS[name].accent })}
        label={(name) => t(`pastel.${name}`)}
        active={scheme === 'light'}
      />

      <ThemedText type="small" themeColor="textSecondary">
        {t('settings.backgroundDark')}
      </ThemedText>
      <Swatches
        names={DARK_TONE_NAMES}
        selected={darkTone}
        onSelect={setDarkTone}
        colors={(name) => ({ fill: DARK_TONES[name].background, dot: DARK_TONES[name].accent, ring: DARK_TONES[name].element })}
        label={(name) => t(`darkTone.${name}`)}
        active={scheme === 'dark'}
      />
    </View>
  );
}

/**
 * Round swatches to pick a background colour: page colour with a dot of the
 * patch colour, like the background itself. The row for the mode not in use
 * is a little paler but can still be chosen.
 */
function Swatches<Name extends string>({
  names,
  selected,
  onSelect,
  colors,
  label,
  active,
}: {
  names: readonly Name[];
  selected: Name;
  onSelect: (name: Name) => void;
  colors: (name: Name) => { fill: string; dot: string; ring?: string };
  label: (name: Name) => string;
  active: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.swatches, !active && styles.inactive]} accessibilityRole="radiogroup">
      {names.map((name) => {
        const isSelected = name === selected;
        const { fill, dot, ring } = colors(name);
        return (
          <Pressable
            key={name}
            onPress={() => onSelect(name)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={label(name)}
            style={({ pressed }) => [styles.swatchItem, pressed && styles.pressed]}>
            <View
              style={[
                styles.swatch,
                { borderColor: isSelected ? theme.tint : theme.border },
                isSelected && styles.swatchSelected,
              ]}>
              <View style={[styles.swatchFill, { backgroundColor: fill }, ring && { borderWidth: 2, borderColor: ring }]}>
                <View style={[styles.swatchDot, { backgroundColor: dot }]} />
              </View>
            </View>
            <ThemedText type="small" themeColor={isSelected ? 'tint' : 'textSecondary'} style={styles.swatchLabel}>
              {label(name)}
            </ThemedText>
          </Pressable>
        );
      })}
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
