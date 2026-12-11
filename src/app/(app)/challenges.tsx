import { StyleSheet } from 'react-native';

import { ChallengeList } from '@/components/challenge-list';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useT } from '@/lib/i18n';

/**
 * All challenges: today's and this week's, with their progress. Reached
 * ones are collected here or on Home.
 */
export default function ChallengesScreen() {
  const { t } = useT();
  return (
    <Screen>
      <ThemedText themeColor="textSecondary" style={styles.hint}>
        {t('challenge.hint')}
      </ThemedText>
      <ChallengeList grouped />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 15, lineHeight: 22 },
});
