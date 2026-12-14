import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { isValidDate } from '@/lib/exam';
import { useT } from '@/lib/i18n';

/** The goal, why and target date fields; shared with the new-project screen. */
export function GoalFields({
  goal,
  why,
  date,
  onGoal,
  onWhy,
  onDate,
  autoFocus,
}: {
  goal: string;
  why: string;
  date: string;
  onGoal: (text: string) => void;
  onWhy: (text: string) => void;
  onDate: (text: string) => void;
  autoFocus?: boolean;
}) {
  const { t } = useT();
  const dateValid = date.trim() === '' || isValidDate(date.trim());
  return (
    <>
      <TextField
        label={t('goal.label')}
        placeholder={t('goal.placeholder')}
        value={goal}
        onChangeText={onGoal}
        maxLength={300}
        multiline
        autoFocus={autoFocus}
      />
      <TextField
        label={t('goal.why')}
        placeholder={t('goal.whyPlaceholder')}
        value={why}
        onChangeText={onWhy}
        maxLength={500}
        multiline
      />
      <TextField
        label={t('goal.date')}
        placeholder="2027-06-30"
        value={date}
        onChangeText={onDate}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ThemedText type="small" themeColor={dateValid ? 'textSecondary' : 'danger'}>
        {dateValid ? t('goal.dateHint') : t('course.examInvalid')}
      </ThemedText>
    </>
  );
}
