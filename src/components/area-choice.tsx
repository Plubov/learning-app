import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Appear } from '@/components/session/motion';
import { OptionCard } from '@/components/session/option-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AREA_COUNT, AREA_ICONS, AREAS, areaLabelKey, toggleArea, type Area } from '@/lib/areas';
import { saveChosenAreas } from '@/lib/areas-data';
import { useT } from '@/lib/i18n';

type Props = {
  /** The areas chosen so far (empty the first time). */
  initial: readonly Area[];
  /** Shown right after sign-in, without a header: keeps clear of the top edge. */
  first?: boolean;
  onSaved: (areas: Area[]) => void;
};

/**
 * The page where the learner picks the 5 areas of life they work on: the
 * axes of the spider chart on Stats. One question, ten choices, a "3 of 5"
 * counter and one button that works once exactly 5 are picked.
 */
export function AreaChoice({ initial, first, onSaved }: Props) {
  const { t } = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<Area[]>([...initial]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = chosen.length === AREA_COUNT;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await saveChosenAreas(chosen);
      onSaved(chosen);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Appear style={[styles.page, first && { paddingTop: insets.top + Spacing.four }]}>
        <ThemedText type="subtitle">{t('area.chooseTitle')}</ThemedText>
        <ThemedText themeColor="textSecondary">{t('area.chooseIntro')}</ThemedText>
        <View style={styles.options}>
          {AREAS.map((area) => {
            const selected = chosen.includes(area);
            return (
              <OptionCard
                key={area}
                label={`${AREA_ICONS[area]}  ${t(areaLabelKey(area))}`}
                // Once 5 are picked the others fade until one is taken away.
                state={selected ? 'selected' : full ? 'done' : 'idle'}
                disabled={!selected && full}
                onPress={() => setChosen((current) => toggleArea(current, area))}
                style={styles.option}
              />
            );
          })}
        </View>
        <ThemedText type="smallBold" style={styles.counter} themeColor={full ? 'text' : 'textSecondary'}>
          {t('area.counter', { n: chosen.length, total: AREA_COUNT })}
        </ThemedText>
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        <Button title={t('area.save')} onPress={save} disabled={!full} busy={busy} />
      </Appear>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: Spacing.three },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  // Two per row on a phone, more on a wide screen.
  option: { flexGrow: 1, flexBasis: 150 },
  counter: { textAlign: 'center' },
});
