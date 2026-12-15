import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OptionCard } from '@/components/session/option-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { AREA_ICONS, areaLabelKey, pickerAreas, type Area } from '@/lib/areas';
import { loadChosenAreas } from '@/lib/areas-data';
import { useT } from '@/lib/i18n';

type Props = {
  value: Area | null;
  /** Tapping the chosen area again clears it (null). */
  onChange: (area: Area | null) => void;
};

/**
 * "Area of life" of a project, course or deck: the learner's 5 areas as
 * chips, the chosen one filled. Its area is kept on offer even when it is
 * no longer among the 5.
 */
export function AreaPicker({ value, onChange }: Props) {
  const { t } = useT();
  const [chosen, setChosen] = useState<Area[] | null>(null);

  useEffect(() => {
    loadChosenAreas().then(
      (areas) => setChosen(areas ?? []),
      () => setChosen([]),
    );
  }, []);

  if (!chosen) return null;
  return (
    <View style={styles.box}>
      <ThemedText type="smallBold">{t('area.pickerTitle')}</ThemedText>
      <View style={styles.chips}>
        {pickerAreas(chosen, value).map((area) => (
          <OptionCard
            key={area}
            compact
            label={`${AREA_ICONS[area]} ${t(areaLabelKey(area))}`}
            state={value === area ? 'selected' : 'idle'}
            onPress={() => onChange(value === area ? null : area)}
          />
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t('area.pickerHint')}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
