import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { Radius, Spacing } from '@/constants/theme';
import type { CourseTime } from '@/lib/focus-data';
import { formatDuration } from '@/lib/focus';
import { useT } from '@/lib/i18n';

const MINUTE = 60_000;

/**
 * "⏱ 12 h 30 min in total" on a project or course page. For a course the
 * total also holds the answer time of its lessons and flashcards; tapping
 * shows the three parts. A project has only timer time, so nothing opens.
 */
export function TimeBanner({ time, course }: { time: CourseTime; course: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const total = time.timerMs + (course ? time.lessonMs + time.reviewMs : 0);
  const parts = [
    { label: t('time.timer'), ms: time.timerMs },
    { label: t('time.lessons'), ms: time.lessonMs },
    { label: t('time.flashcards'), ms: time.reviewMs },
  ];
  const headline = total < MINUTE ? t('time.none') : t('time.total', { time: formatDuration(total) });

  const body = (
    <ThemedView type="backgroundElement" style={styles.banner}>
      <View style={styles.head}>
        <ThemedText style={styles.headline}>{headline}</ThemedText>
        {course && total >= MINUTE && (
          <View style={open && { transform: [{ rotate: '180deg' }] }}>
            <AppIcon name="down" size={18} />
          </View>
        )}
      </View>
      {course && open && (
        <View style={styles.parts}>
          {parts.map((part) => (
            <View key={part.label} style={styles.part}>
              <ThemedText type="small" themeColor="textSecondary">
                {part.label}
              </ThemedText>
              <ThemedText type="smallBold">{formatDuration(part.ms)}</ThemedText>
            </View>
          ))}
          <ThemedText type="small" themeColor="textSecondary">
            {t('time.answerNote')}
          </ThemedText>
        </View>
      )}
    </ThemedView>
  );

  if (!course || total < MINUTE) return body;
  return (
    <PressScale
      onPress={() => setOpen(!open)}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}>
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  headline: { fontWeight: 600 },
  parts: { gap: Spacing.one },
  part: { flexDirection: 'row', justifyContent: 'space-between' },
});
