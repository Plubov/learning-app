import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ChoiceChips } from '@/components/choice-chips';
import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { DESIGN_NAMES, Spacing, themeColors, type AppearanceMode } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';
import { useT } from '@/lib/i18n';

const MODES: AppearanceMode[] = ['system', 'light', 'dark'];

/**
 * Settings → Appearance: light, dark or like the device, and the design.
 * Each design is shown as a small screen in the mode in use: its block of
 * colour with the button on it, and the page below.
 */
export function AppearancePicker() {
  const theme = useTheme();
  const { t } = useT();
  const { mode, setMode, design, setDesign, scheme } = useAppearance();

  return (
    <View style={styles.wrap}>
      <ChoiceChips options={MODES} value={mode} label={(m) => t(`settings.mode.${m}`)} onChange={setMode} />

      <ThemedText type="small" themeColor="textSecondary">
        {t('settings.design')}
      </ThemedText>
      <View style={styles.designs} accessibilityRole="radiogroup">
        {DESIGN_NAMES.map((name) => {
          const selected = name === design;
          const colors = themeColors(scheme, name);
          return (
            <PressScale
              key={name}
              onPress={() => setDesign(name)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={t(`design.${name}`)}
              style={styles.item}>
              <View
                style={[
                  styles.screen,
                  { backgroundColor: colors.background, borderColor: selected ? theme.tint : theme.border },
                ]}>
                <View style={[styles.block, { backgroundColor: colors.hero }]}>
                  <View style={[styles.button, { backgroundColor: colors.heroButton }]}>
                    {selected && <AppIcon name="check" size={14} color={colors.onHeroButton} />}
                  </View>
                </View>
              </View>
              <ThemedText type="small" themeColor={selected ? 'text' : 'textSecondary'} style={styles.label}>
                {t(`design.${name}`)}
              </ThemedText>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  designs: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  item: { alignItems: 'center', gap: Spacing.one, width: 68 },
  screen: { width: 64, height: 84, borderRadius: 16, borderWidth: 2, overflow: 'hidden' },
  block: {
    height: 52,
    padding: Spacing.two,
    justifyContent: 'flex-end',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  button: { height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
