import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { FeedbackBar } from '@/components/session/feedback-bar';
import { usePop } from '@/components/session/motion';
import { OptionCard } from '@/components/session/option-card';
import { ResultSummary } from '@/components/session/result-summary';
import { SessionLayout } from '@/components/session/session-layout';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/**
 * Design preview, only in development (`npx expo start`, then open
 * /dev-preview). It shows the session parts with sample data and needs no
 * sign-in, so design changes can be checked quickly. The published website
 * sends this address to the start page.
 */
export default function DevPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const [correct, setCorrect] = useState(true);
  const [sound, setSound] = useState(true);
  const { scale } = usePop();
  const noop = () => {};

  return (
    <SessionLayout
      progress={0.4}
      sound={sound}
      onToggleSound={() => setSound((s) => !s)}
      onClose={noop}
      footer={
        <FeedbackBar
          correct={correct}
          title={correct ? 'Correct!' : 'Not quite'}
          answer={correct ? undefined : '사과'}
          explanation="사과 means apple."
          buttonTitle="Continue"
          onContinue={() => setCorrect((c) => !c)}
        />
      }>
      <ThemedText type="subtitle">What does 사과 mean?</ThemedText>
      <OptionCard label="Apple (idle)" state="idle" onPress={noop} />
      <OptionCard label="Pear (selected)" state="selected" onPress={noop} />
      <OptionCard label="Apple (correct)" state="correct" onPress={noop} />
      <OptionCard label="Grape (wrong)" state="wrong" onPress={noop} />
      <OptionCard label="Melon (done)" state="done" onPress={noop} />
      <View style={styles.tiles}>
        {['저는', '사과를', '먹어요'].map((w) => (
          <OptionCard key={w} label={w} state="idle" compact onPress={noop} />
        ))}
      </View>
      <ThemedText>Body text, and a link:</ThemedText>
      <ThemedText type="linkPrimary">Forgot password?</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Small secondary text for hints and labels.
      </ThemedText>
      <ProgressBar value={0.6} />
      <Button title="Primary" onPress={noop} />
      <Button title="Secondary" variant="secondary" onPress={noop} />
      <Button title="Flashcards" tone="flashcards" onPress={noop} />
      <ResultSummary
        perfect
        title="Lesson done!"
        text="You learned 8 new words."
        stats={[
          { value: '8', label: 'words' },
          { value: '92%', label: 'right' },
          { value: '+40', label: 'points' },
        ]}
        scale={scale}
      />
      <View style={{ height: Spacing.five }} />
    </SessionLayout>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
