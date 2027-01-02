import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { HeroBlock } from '@/components/hero-block';
import { HeroTone } from '@/components/hero-tone';
import { useHideTabBar } from '@/components/floating-tab-bar';
import { GoalTransition } from '@/components/session/goal-transition';
import { PointsBadge, type Lucky } from '@/components/session/rewards';
import { checkAchievements } from '@/lib/achievements';
import { checkAnswer } from '@/lib/ai';
import { isOnline, withTimeout } from '@/lib/network';
import { Screen } from '@/components/screen';
import { KoreanTextField } from '@/components/korean-text-field';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { PressScale } from '@/components/press-scale';
import { answerHero, flashcardHero, Radius, RATING_TONES, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getDeviceId } from '@/lib/device-id';
import { examSettings } from '@/lib/exam';
import { useAppearance } from '@/lib/appearance';
import { useT } from '@/lib/i18n';
import type { TextKey } from '@/lib/i18n/en';
import { isDueInSession, withoutListening } from '@/lib/review-session';
import {
  createScheduler,
  formatInterval,
  previewIntervals,
  REVIEW_RATINGS,
  reviewCard,
  type ReviewRating,
  type Scheduler,
} from '@/lib/scheduling';
import { updateKeptCard } from '@/lib/card-cache';
import { newClientId, type QueuedReview } from '@/lib/outbox-core';
import { flushOutbox, onReviewSynced, queueReview, useWaitingReviews } from '@/lib/review-outbox';
import { loadSessionCardsOrKept, type SessionCard } from '@/lib/session-cards';
import { getAutoplay, setAutoplay, speakKorean, stopSpeaking } from '@/lib/speech';
import { answerCloseness, cleanText } from '@/lib/text';
import { deviceTimeZone } from '@/lib/time-zone';

const RATING_LABELS: Record<ReviewRating, TextKey> = {
  1: 'review.again',
  2: 'review.hard',
  3: 'review.good',
  4: 'review.easy',
};
/** The rating recorded for "I don't know". */
const AGAIN: ReviewRating = 1;
/** New words per deck added by "Learn more", beyond today's limit. */
const STUDY_MORE_COUNT = 10;

/** What is known once the answer side is showing. */
type Revealed = {
  intervals: Record<ReviewRating, number>;
  /**
   * Production cards only: what was typed and whether it matched.
   * `dontKnow`: "I don't know" was pressed instead of typing. `close`: right,
   * but not written exactly (a typo, missing blanks or spaces; see answerCloseness).
   */
  typed: Typed | null;
};

/** How long the AI check of a typed answer may take before the app's own verdict stands (weak connections). */
const AI_CHECK_MS = 6000;
/** How long the end waits for the last ratings to reach the database. */
const SETTLE_MS = 1500;

type Typed = {
  value: string;
  correct: boolean;
  close: boolean;
  dontKnow: boolean;
  /** Korean that matched no stored form is being checked by AI (another word with the same meaning counts). */
  checking?: boolean;
  /** AI found it means the same (여자 for 여성); `feedback` says how the two differ. */
  synonym?: boolean;
  feedback?: string;
};

/** How a flashcard session ended (for the daily session, which goes on after it). */
export type FlashcardResult = {
  done: number;
  points: number;
  /** The daily goal was reached here; celebrated at the end of the lesson that follows. */
  goalReached: boolean;
};

type Props = {
  /** Only this deck; without, all active decks. */
  deckId?: string;
  /** At most this many cards (the daily session, where a lesson follows); the rest stay due. */
  limit?: number;
  /**
   * Called when the cards are done, instead of showing the end page (the
   * daily session goes on with its lesson). Without it, the session ends
   * with its own page and "Learn more".
   */
  onDone?: (result: FlashcardResult) => void;
  /** A line above the card, e.g. "Part 1 of 2 · Flashcards". */
  label?: string;
};

/**
 * A flashcard review: due cards and today's new words, one at a time,
 * rated Again / Hard / Good / Easy and scheduled with FSRS (record_review).
 * Used by the review screen (/review) and by the daily session.
 */
export function FlashcardSession(props: Props) {
  const { scheme } = useAppearance();
  return (
    <HeroTone colors={flashcardHero(scheme)}>
      <Session {...props} />
    </HeroTone>
  );
}

function Session({ deckId, limit, onDone, label }: Props) {
  const theme = useTheme();
  const { scheme } = useAppearance();
  const { t } = useT();
  // A review is a session: no tab bar to lead away from it.
  useHideTabBar();
  const [scheduler, setScheduler] = useState<Scheduler | null>(null);
  // Schedulers with exam settings, by exam date: cards of a deck with an
  // exam ahead are scheduled with a shorter maximum interval (see exam.ts).
  const [examSchedulers, setExamSchedulers] = useState<Record<string, Scheduler>>({});
  const [queue, setQueue] = useState<SessionCard[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [answer, setAnswer] = useState('');
  const [shownAt, setShownAt] = useState(0); // when the current card appeared
  const [saving, setSaving] = useState(false);
  // The cards came from the device: no connection when the session started.
  const [offline, setOffline] = useState(false);
  const outbox = useWaitingReviews();
  // Ratings of this session not confirmed by the database yet: their points
  // arrive when it has saved them (right away with a connection).
  const ownReviews = useRef(new Set<string>());
  // After the last card: the last ratings had a moment to arrive (with
  // them the points and whether the daily goal was reached), so the end
  // and the goal page show what was earned.
  const [doneCount, setDoneCount] = useState(0);
  // The number of ratings when the end last settled: a new rating (after
  // "Learn more") makes it wait again.
  const [settledAt, setSettledAt] = useState(-1);
  const empty = queue !== null && queue.length === 0;
  useEffect(() => {
    if (!empty) return;
    let active = true;
    const rated = doneCount;
    Promise.race([flushOutbox(), new Promise((resolve) => setTimeout(resolve, SETTLE_MS))]).finally(
      () => active && setSettledAt(rated),
    );
    return () => {
      active = false;
    };
  }, [empty, doneCount]);
  const settled = settledAt === doneCount;
  const [points, setPoints] = useState(0); // earned in this session
  const [lucky, setLucky] = useState<Lucky | null>(null); // the last lucky review
  const [autoplay, setAutoplayState] = useState<boolean | null>(null); // null = loading
  // 0 = today's limit only; STUDY_MORE_COUNT after "Learn more".
  const [extraNew, setExtraNew] = useState(0);
  const [loadNumber, setLoadNumber] = useState(0); // increased to reload the queue
  const [moreNewAvailable, setMoreNewAvailable] = useState(false);
  // The daily goal was reached: noted only, and celebrated with a page of its
  // own after the last card (GoalTransition), never between two cards.
  const [goalReached, setGoalReached] = useState(false);
  const [goalShown, setGoalShown] = useState(false);
  // Counts AI checks of typed answers, so a late verdict does not land on the next card.
  const checkNumber = useRef(0);
  // "Can't listen right now": listening cards taken out of this session.
  // Nothing is recorded for them, so they stay due for the next session.
  const [skippedListening, setSkippedListening] = useState<SessionCard[]>([]);
  // Read by the loading effect, so "Learn more" also leaves them out.
  const skipListeningRef = useRef(false);
  // Stable function, so the running transition is not restarted on re-render.
  const endGoal = useCallback(() => setGoalShown(true), []);

  // Points, lucky bonuses and the daily goal come from the database once it
  // has saved a rating of this session.
  useEffect(
    () =>
      onReviewSynced((synced) => {
        if (!ownReviews.current.delete(synced.clientId)) return;
        setPoints((sum) => sum + synced.points);
        if (synced.bonus > 0) setLucky((last) => ({ id: (last?.id ?? 0) + 1, amount: synced.bonus }));
        if (synced.goalReached) setGoalReached(true);
      }),
    [],
  );

  useEffect(() => {
    getAutoplay().then(setAutoplayState, () => setAutoplayState(true));
    return () => {
      stopSpeaking(); // no voice after leaving the screen
    };
  }, []);

  // Korean is on screen (or is the question): the front of a recognition or
  // listening card, or a production card after "Check". Read it aloud once
  // each time that happens.
  const current = queue?.[0];
  const koreanShown =
    current !== undefined && (current.card_type !== 'production' || revealed !== null);
  const currentTerm = current?.item.term;
  // Reading aloud and the Korean keyboard are for Korean decks only; cards
  // of other decks (e.g. a course on another subject) are plain text.
  const currentIsKorean = current?.item.target_lang === 'ko';
  useEffect(() => {
    if (autoplay && koreanShown && currentTerm && currentIsKorean) speakKorean(currentTerm);
  }, [autoplay, koreanShown, currentTerm, currentIsKorean, shownAt]);

  function toggleAutoplay() {
    const next = !autoplay;
    setAutoplayState(next);
    setAutoplay(next);
    if (!next) stopSpeaking();
  }

  useEffect(() => {
    let active = true;
    const now = new Date();
    Promise.all([createScheduler(), loadSessionCardsOrKept(extraNew, deckId)])
      .then(async ([newScheduler, session]) => {
        const dates = [...new Set(session.cards.map((c) => c.item.exam_date))];
        const forExams: Record<string, Scheduler> = {};
        for (const date of dates) {
          const settings = examSettings(date, now);
          if (date && settings) forExams[date] = await createScheduler(settings);
        }
        return [newScheduler, session, forExams] as const;
      })
      .then(
      ([newScheduler, session, forExams]) => {
        if (!active) return;
        setScheduler(newScheduler);
        setExamSchedulers(forExams);
        const cards = limit === undefined ? session.cards : session.cards.slice(0, limit);
        if (skipListeningRef.current) {
          const { kept, skipped } = withoutListening(cards);
          setQueue(kept);
          setSkippedListening((before) => addCards(before, skipped));
        } else {
          setQueue(cards);
        }
        setMoreNewAvailable(session.moreNewAvailable);
        setOffline(session.offline);
        setShownAt(new Date().getTime());
      },
      (reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : String(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [extraNew, loadNumber, deckId, limit]);

  function studyMore() {
    setQueue(null); // shows "Loading…" while the next words are fetched
    setError(null);
    // Each press asks for STUDY_MORE_COUNT words beyond those introduced so
    // far today (the ones just learned already count as introduced).
    setExtraNew(STUDY_MORE_COUNT);
    setLoadNumber((n) => n + 1);
  }

  /** Takes every listening card out of this session (see skippedListening). */
  function skipListening() {
    if (!queue) return;
    stopSpeaking();
    skipListeningRef.current = true;
    const { kept, skipped } = withoutListening(queue);
    setSkippedListening(addCards(skippedListening, skipped));
    setQueue(kept);
    setRevealed(null);
    setAnswer('');
    setError(null);
    setShownAt(new Date().getTime());
  }

  /** Puts the skipped listening cards back, at the end of this session. */
  function listenAfterAll() {
    skipListeningRef.current = false;
    setQueue([...(queue ?? []), ...skippedListening]);
    setSkippedListening([]);
    setShownAt(new Date().getTime());
  }

  if (error && !queue) {
    return (
      <Screen>
        <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>
      </Screen>
    );
  }
  if (!queue || !scheduler) {
    return (
      <Screen>
        <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
      </Screen>
    );
  }

  const card = queue[0];
  if (!card && !settled) {
    return (
      <Screen>
        <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
      </Screen>
    );
  }
  if (!card && onDone) {
    // The daily session goes on; skipped listening cards simply stay due.
    return (
      <>
        <DoneSignal onDone={onDone} result={{ done: doneCount, points, goalReached }} />
      </>
    );
  }
  if (!card && goalReached && !goalShown) {
    return (
      <View style={styles.fill}>
        <GoalTransition onDone={endGoal} />
      </View>
    );
  }
  if (!card) {
    return (
      <View style={styles.fill}>
        <Screen>
          <ThemedText type="subtitle">{t('review.done')}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {doneCount === 0 ? t('review.noneDue') : t('review.summary', { n: doneCount, points })}
            {moreNewAvailable && ` ${t('review.newDone')}`}
          </ThemedText>
          {skippedListening.length > 0 && (
            <>
              <ThemedText themeColor="textSecondary">
                {skippedListening.length === 1
                  ? t('review.listeningSaved1')
                  : t('review.listeningSaved', { n: skippedListening.length })}
              </ThemedText>
              <Button
                title={t('review.canListen')}
                variant="secondary"
                onPress={listenAfterAll}
              />
            </>
          )}
          {moreNewAvailable && (
            <Button title={t('review.learnMore', { n: STUDY_MORE_COUNT })} onPress={studyMore} />
          )}
          <Button
            title={t('common.back')}
            variant={moreNewAvailable ? 'secondary' : 'primary'}
            onPress={() => router.back()}
          />
        </Screen>
      </View>
    );
  }

  const isProduction = card.card_type === 'production';
  const isListening = card.card_type === 'listening';
  /**
   * Only production cards (meaning → Korean) are typed and checked. A
   * listening card asks for the meaning of what is heard and is self-graded,
   * like recognition: typing what you hear would be the production card's
   * task a second time.
   */
  const typesAnswer = isProduction;

  // Violet while asking; green or red once a typed answer is checked.
  const typed = revealed?.typed;
  const checked = typed && !typed.checking ? typed : null;
  const block = checked ? answerHero(theme, checked.correct) : theme;
  const ink = { color: block.onHero };
  const listenButton = (large: boolean) => (
    <PressScale
      onPress={() => speakKorean(card.item.term)}
      accessibilityRole="button"
      accessibilityLabel={t('review.listenButton')}
      hitSlop={Spacing.two}>
      <AppIcon name="sound" size={large ? 72 : 30} color={block.onHero} />
    </PressScale>
  );

  const isKorean = card.item.target_lang === 'ko';
  const AnswerField = isKorean ? KoreanTextField : TextField;
  // Outside languages the card is a question with its answer on the back.
  let instruction = card.item.target_lang ? t('review.whatMeans') : t('review.whatAnswer');
  if (isProduction) instruction = t(isKorean ? 'review.typeKorean' : 'review.typeTerm');
  if (isListening) instruction = t('review.listen');

  /** The scheduler for a card: its deck's exam settings when an exam is ahead. */
  const schedulerFor = (c: SessionCard) => examSchedulers[c.item.exam_date ?? ''] ?? scheduler;

  /** Shows the answer side; `dontKnow` when "I don't know" was pressed instead of typing. */
  function reveal(dontKnow = false) {
    if (!scheduler || !card) return;
    const typed: Typed | null = typesAnswer
      ? dontKnow
        ? { value: '', correct: false, close: false, dontKnow: true }
        : closenessOf(cleanText(answer), card.item.term)
      : null;
    // Korean that is not the stored word may still mean the same: AI decides
    // (not offline: then the app's own verdict stands at once).
    const askAi =
      typed !== null &&
      !typed.correct &&
      !typed.dontKnow &&
      typed.value !== '' &&
      card.item.target_lang === 'ko' &&
      isOnline();
    setRevealed({
      intervals: previewIntervals(schedulerFor(card), card, new Date()),
      typed: typed && askAi ? { ...typed, checking: true } : typed,
    });
    if (!askAi) return;
    const asked = ++checkNumber.current;
    withTimeout(
      checkAnswer(null, { kind: 'flashcard', prompt: card.item.meaning, answers: [card.item.term], given: typed.value }),
      AI_CHECK_MS,
    ).then(
      (verdict) => {
        // Only for the card still shown (the learner may have rated it already).
        if (asked !== checkNumber.current) return;
        setRevealed((shown) =>
          shown?.typed
            ? {
                ...shown,
                typed: { ...shown.typed, checking: false, correct: verdict.correct, synonym: verdict.correct, feedback: verdict.feedback },
              }
            : shown,
        );
      },
      () => {
        // Without AI (offline, daily limit) the app's own verdict stays.
        if (asked === checkNumber.current) setRevealed((shown) => shown?.typed ? { ...shown, typed: { ...shown.typed, checking: false } } : shown);
      },
    );
  }

  async function rate(rating: ReviewRating) {
    if (!scheduler || !card || !queue || !revealed) return;
    checkNumber.current++; // a verdict still on its way belongs to this card, no longer shown
    const now = new Date();
    const schedule = reviewCard(schedulerFor(card), card, rating, now);

    setSaving(true);
    setError(null);
    const clientId = newClientId();
    const review: QueuedReview = {
      clientId,
      cardId: card.id,
      args: {
        p_card_id: card.id,
        p_rating: rating,
        p_reviewed_at: now.toISOString(),
        p_schedule: schedule,
        p_duration_ms: now.getTime() - shownAt,
        p_device_id: await getDeviceId(),
        p_time_zone: deviceTimeZone(),
        p_client_id: clientId,
        // Recognition and listening are self-graded: no typed answer, correctness not checked.
        ...(revealed.typed && {
          p_correct: revealed.typed.correct,
          p_response: revealed.typed.dontKnow
            ? { type: 'dont_know' }
            : { type: 'text', value: revealed.typed.value, ...(revealed.typed.synonym ? { checked: 'ai' as const } : {}) },
        }),
      },
    };
    // Kept on the device first and sent in the background (review-outbox.ts):
    // the next card comes at once, with or without a connection.
    try {
      ownReviews.current.add(clientId);
      await queueReview(review);
      await updateKeptCard(card.id, schedule);
    } catch (reason) {
      ownReviews.current.delete(clientId);
      setSaving(false);
      setError(reason instanceof Error ? reason.message : String(reason)); // the card stays
      return;
    }
    setSaving(false);

    const rest = queue.slice(1);
    // "Again" and learning steps are due within minutes: show them again at the end.
    setQueue(isDueInSession(schedule.due_at, now) ? [...rest, { ...card, ...schedule }] : rest);
    setDoneCount(doneCount + 1);
    setRevealed(null);
    setAnswer('');
    setShownAt(new Date().getTime());
  }

  return (
    <View style={styles.fill}>
      <Screen>
        {label && <ThemedText type="smallBold">{label}</ThemedText>}
        <View style={styles.topRow}>
          <View style={styles.iconRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('review.left', { n: queue.length })} ·
            </ThemedText>
            <PointsBadge points={points} lucky={lucky} />
          </View>
          {autoplay !== null && (
            <Button size="mini" variant="secondary" title={t(autoplay ? 'review.autoOn' : 'review.autoOff')} onPress={toggleAutoplay} />
          )}
        </View>
        {(offline || outbox.waiting > 0 || outbox.rejected > 0) && (
          <ThemedText type="small" themeColor="textSecondary">
            {[
              offline ? t('review.offline') : null,
              outbox.waiting > 0 ? t('review.waiting', { n: outbox.waiting }) : null,
              outbox.rejected > 0 ? t('review.rejected', { n: outbox.rejected }) : null,
            ]
              .filter((part) => part !== null)
              .join(' · ')}
          </ThemedText>
        )}
        <HeroBlock style={[styles.card, { backgroundColor: block.hero }]}>
          <ThemedText style={{ color: block.heroMuted, fontWeight: 600 }}>{instruction}</ThemedText>
          {isListening ? (
            listenButton(true)
          ) : (
            <ThemedText style={[styles.prompt, ink]}>
              {isProduction ? card.item.meaning : card.item.term}
            </ThemedText>
          )}
          {card.card_type === 'recognition' && isKorean && listenButton(false)}

          {revealed && (
            <>
              <View style={[styles.divider, { backgroundColor: block.heroChart }]} />
              <ThemedText style={[styles.prompt, ink]}>
                {isProduction || isListening ? card.item.term : card.item.meaning}
              </ThemedText>
              {/* The meaning is the answer; the Korean shows what was heard. */}
              {isListening && <ThemedText style={[styles.meaning, ink]}>{card.item.meaning}</ThemedText>}
              {isProduction && isKorean && listenButton(false)}
              {revealed.typed && (
                <View style={styles.verdict}>
                  {checked && (
                    <View style={[styles.mark, { backgroundColor: block.heroButton }]}>
                      <AppIcon name={checked.correct ? 'check' : 'close'} size={18} color={block.onHeroButton} />
                    </View>
                  )}
                  <ThemedText style={[styles.verdictText, { color: block.heroMuted }]}>
                    {revealed.typed.dontKnow
                      ? t('review.notKnown')
                      : revealed.typed.checking
                        ? t('review.checking', { value: revealed.typed.value })
                      : revealed.typed.synonym
                        ? t('review.synonym', { value: revealed.typed.value })
                      : revealed.typed.close
                        ? t('review.close', { value: revealed.typed.value })
                        : revealed.typed.correct
                          ? t('review.correct')
                        : t('review.youTyped', {
                            value: revealed.typed.value === '' ? t('ex.nothing') : revealed.typed.value,
                          })}
                  </ThemedText>
                </View>
              )}
              {revealed.typed?.feedback ? (
                <ThemedText type="small" style={[styles.notes, { color: block.heroMuted }]}>
                  {revealed.typed.feedback}
                </ThemedText>
              ) : null}
              {card.item.notes && (
                <ThemedText type="small" style={[styles.notes, { color: block.heroMuted }]}>
                  {card.item.notes}
                </ThemedText>
              )}
            </>
          )}
        </HeroBlock>

        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}

        {!revealed && typesAnswer && (
          <AnswerField
            key={card.id} // a fresh, focused input for every card
            placeholder={isKorean ? '한국어' : t('ex.yourAnswer')}
            value={answer}
            onChangeText={setAnswer}
            onSubmitEditing={() => reveal()}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            submitBehavior="submit"
          />
        )}
        {!revealed && (
          <Button
            tone="flashcards"
            title={typesAnswer ? t('common.check') : t('review.showAnswer')}
            onPress={() => reveal()}
          />
        )}
        {!revealed && typesAnswer && (
          <Button title={t('review.dontKnow')} variant="secondary" onPress={() => reveal(true)} />
        )}
        {!revealed && isListening && (
          <Button title={t('review.cantListen')} variant="secondary" onPress={skipListening} />
        )}

        {/* Not known: nothing to weigh up, so one button that records "Again". */}
        {revealed?.typed?.dontKnow && (
          <Button title={t('common.continue')} onPress={() => rate(AGAIN)} busy={saving} enterKey />
        )}

        {revealed && !revealed.typed?.dontKnow && (
          <View style={styles.ratings}>
            {REVIEW_RATINGS.map((rating) => (
              <Pressable
                key={rating}
                onPress={() => rate(rating)}
                disabled={saving}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.rating,
                  { backgroundColor: RATING_TONES[rating][scheme][0] },
                  (saving || pressed) && styles.dimmed,
                ]}>
                <ThemedText type="smallBold" style={{ color: RATING_TONES[rating][scheme][1] }}>
                  {t(RATING_LABELS[rating])}
                </ThemedText>
                <ThemedText type="small" style={{ color: RATING_TONES[rating][scheme][1] }}>
                  {formatInterval(revealed.intervals[rating])}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}
      </Screen>
    </View>
  );
}

/**
 * A typed answer judged leniently: small typos and missing blanks or spaces
 * still count as right (recorded as correct), so the learner is not held up
 * by details; they see the exact form on the card.
 */
function closenessOf(value: string, term: string) {
  const closeness = answerCloseness(value, term);
  return { value, correct: closeness !== 'wrong', close: closeness === 'close', dontKnow: false };
}

/** Reports the end once, after the last card. */
function DoneSignal({ onDone, result }: { onDone: (result: FlashcardResult) => void; result: FlashcardResult }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    onDone(result);
    // The reviews just saved may have reached a milestone.
    checkAchievements();
  }, [onDone, result]);
  return null;
}

/** `before` plus the cards of `more` that are not in it yet. */
function addCards(before: SessionCard[], more: SessionCard[]): SessionCard[] {
  const known = new Set(before.map((c) => c.id));
  return [...before, ...more.filter((c) => !known.has(c.id))];
}

const styles = StyleSheet.create({
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  fill: { flex: 1 },
  card: {
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 240,
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meaning: { fontSize: 20, lineHeight: 28, textAlign: 'center' },
  prompt: { fontSize: 44, lineHeight: 56, fontWeight: 600, textAlign: 'center' },
  divider: { height: 1, alignSelf: 'stretch' },
  notes: { textAlign: 'center' },
  verdict: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  verdictText: { flexShrink: 1, fontSize: 18, lineHeight: 26, fontWeight: 600 },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ratings: { flexDirection: 'row', gap: Spacing.two },
  rating: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Radius.control,
    paddingVertical: Spacing.two + Spacing.one,
  },
  dimmed: { opacity: 0.5 },
});
