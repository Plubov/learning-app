import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { CardButton, CardChip, CardProgress, CardText, ColorCard } from '@/components/color-card';
import { useHoldTabSwipe } from '@/components/swipe-lock';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { progressPercent, stepLabel } from '@/lib/course-progress';
import type { HomeCourse } from '@/lib/courses';
import { useT } from '@/lib/i18n';

/** Share of the width a slide takes; the neighbours peek in at the sides. */
const SLIDE_SHARE = 0.86;
const GAP = Spacing.three;

/**
 * The courses as big coloured slides, side by side: swipe (or tap the dots
 * below) to change between them. The slide in the middle is full size; the
 * ones beside it are a little smaller, tilted and paler, and turn upright
 * as they come in. Each slide shows the course's next lesson (or its due
 * review stop) with a button that starts it; the slide itself opens the
 * course.
 */
export function CourseCarousel({ courses }: { courses: readonly HomeCourse[] }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The web ignores snapToInterval: there the carousel settles on the
  // nearest slide shortly after scrolling stops.
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [x] = useState(() => new Animated.Value(0));
  // A swipe on the slides moves only the slides, not the tabs.
  const holdTabSwipe = useHoldTabSwipe();

  const single = courses.length === 1;
  const slide = single ? width : Math.round(width * SLIDE_SHARE);
  const step = slide + GAP;
  const side = single ? 0 : (width - slide) / 2;

  /** Keeps the dots up to date and, on the web, settles on the nearest slide. */
  function onScrolled(event: { nativeEvent: { contentOffset: { x: number } } }) {
    const offset = event.nativeEvent.contentOffset.x;
    const i = Math.max(0, Math.min(courses.length - 1, Math.round(offset / step)));
    if (i !== index) setIndex(i);
    if (Platform.OS !== 'web') return;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (Math.abs(offset - i * step) > 1) scroll.current?.scrollTo({ x: i * step, animated: true });
    }, 140);
  }

  function goTo(i: number) {
    scroll.current?.scrollTo({ x: i * step, animated: true });
    setIndex(i);
  }

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.ScrollView
          {...(single ? {} : holdTabSwipe)}
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          scrollEnabled={!single}
          // The negative margin lets the neighbours reach the screen edge.
          style={{ marginHorizontal: -Spacing.three }}
          contentContainerStyle={{ paddingHorizontal: side + Spacing.three, gap: GAP }}
          scrollEventThrottle={16}
          onScroll={(event) => {
            x.setValue(event.nativeEvent.contentOffset.x);
            onScrolled(event);
          }}>
          {courses.map((course, i) => {
            const range = [(i - 1) * step, i * step, (i + 1) * step];
            const motion = single
              ? undefined
              : {
                  opacity: x.interpolate({
                    inputRange: range,
                    outputRange: [0.55, 1, 0.55],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    { perspective: 900 },
                    {
                      scale: x.interpolate({
                        inputRange: range,
                        outputRange: [0.9, 1, 0.9],
                        extrapolate: 'clamp',
                      }),
                    },
                    {
                      rotateY: x.interpolate({
                        inputRange: range,
                        outputRange: ['14deg', '0deg', '-14deg'],
                        extrapolate: 'clamp',
                      }),
                    },
                    {
                      rotateZ: x.interpolate({
                        inputRange: range,
                        outputRange: ['-3deg', '0deg', '3deg'],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                };
            return (
              <Animated.View key={course.id} style={[{ width: slide }, motion]}>
                <Slide course={course} />
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      )}
      {!single && (
        <View style={styles.dots} accessibilityRole="tablist">
          {courses.map((course, i) => (
            <Pressable
              key={course.id}
              onPress={() => goTo(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={course.title}
              hitSlop={Spacing.two}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: i === index ? theme.tint : theme.backgroundSelected },
                  i === index && styles.dotActive,
                ]}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** One course: its next step in big letters, its progress and the button that starts it. */
function Slide({ course }: { course: HomeCourse }) {
  const { t } = useT();
  const next = course.next;
  const review = course.review;
  let headline = t('home.noPlan');
  if (course.planned) {
    if (review) headline = `${t('stop.title')}: ${t('stop.lessons', { n: review.afterPosition })}`;
    else
      headline = next ? t('common.lessonTitle', { n: next.position, title: next.title }) : t('home.allDone');
  }
  const start = !course.planned
    ? null
    : review
      ? { label: t('stop.start'), href: `/courses/${course.id}/review/${review.afterId}` as const }
      : next
        ? { label: t(stepLabel(next.step)), href: `/courses/${course.id}/lessons/${next.id}` as const }
        : null;
  return (
    <ColorCard
      id={course.id}
      onPress={() => router.push(`/courses/${course.id}`)}
      accessibilityLabel={`${course.title}: ${headline}`}
      accessibilityHint={t('home.courseOverview')}
      style={styles.slide}
      footer={
        <CardButton
          label={start ? `${start.label} ›` : `${t('course.open')} ›`}
          onPress={() => router.push(start ? start.href : `/courses/${course.id}`)}
        />
      }>
      <View style={styles.labelRow}>
        {course.priority && <AppIcon name="star" size={18} />}
        <View style={styles.shrink}>
          <CardText kind="label" numberOfLines={1}>
            {course.title}
          </CardText>
        </View>
      </View>
      {course.planned && (review || next) && <AppIcon name={review ? 'review' : 'lesson'} size={36} />}
      <CardText kind="headline" numberOfLines={3}>
        {headline}
      </CardText>
      <View style={styles.grow} />
      {course.planned && (
        <>
          <CardProgress value={course.done / Math.max(1, course.total)} />
          <View style={styles.chips}>
            <CardChip label={t('course.percentDone', { n: progressPercent(course.done, course.total) })} />
            <CardChip label={t('course.lessonsDone', { done: course.done, total: course.total })} />
          </View>
        </>
      )}
    </ColorCard>
  );
}

const styles = StyleSheet.create({
  slide: { minHeight: 260 },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two, marginTop: Spacing.three },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 22 },
});
