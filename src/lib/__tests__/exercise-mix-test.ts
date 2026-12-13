import { fewerTyped, withFreeTalk } from '@/lib/exercise-mix';
import { sentenceMatches, typedRight, type Exercise } from '@/lib/exercises';
import type { FlowPage } from '@/lib/lesson-flow';
import { judgeAnswer } from '@/lib/talk';
import { withoutSubject } from '@/lib/text';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const translate = (prompt: string, answer: string, alternatives: string[] = []): Exercise => ({
  kind: 'translate',
  itemId: 'i',
  prompt,
  answer,
  alternatives,
  explanation: '',
});
const page = (exercise: Exercise, test = false): FlowPage => ({
  kind: 'exercise',
  exercise,
  retry: false,
  test,
});

describe('the subject "I" is optional', () => {
  it('removes only 저는, 제가, 나는 and 내가', () => {
    expect(withoutSubject('저는 지금 물 마셔요')).toBe('지금 물 마셔요');
    expect(withoutSubject('네, 같이 먹어요')).toBe('네, 같이 먹어요');
    expect(withoutSubject('저는')).toBe('저는');
  });

  it('accepts built sentences with or without it', () => {
    expect(sentenceMatches(['지금', '물', '마셔요'], '저는 지금 물 마셔요')).toBe(true);
    expect(sentenceMatches(['저는', '지금', '가요'], '지금 가요')).toBe(true);
    expect(sentenceMatches(['물', '지금', '마셔요'], '저는 지금 물 마셔요')).toBe(false);
  });

  it('accepts typed translations with or without it', () => {
    expect(typedRight('저는 지금 가요', { answer: '지금 가요', alternatives: [] })).toBe(true);
    expect(typedRight('자는 지금 가요', { answer: '지금 가요', alternatives: [] })).toBe(false);
  });

  it('accepts conversation answers with or without it, but not another meaning', () => {
    expect(judgeAnswer(['커피 마셔요'], ['저는 커피 마셔요.']).correct).toBe(true);
    expect(judgeAnswer(['와요'], ['지금 가요.']).correct).toBe(false);
  });
});

describe('fewerTyped', () => {
  const random = () => 0.3;

  it('keeps one translation to type (in the test) and builds the others from tiles', () => {
    const pages = [
      page(translate('Ich gehe jetzt.', '지금 가요', ['저는 지금 가요'])),
      page(translate('Ich trinke Wasser.', '물 마셔요')),
      page(translate('Wer kommt?', '누가 와요?'), true),
    ];
    const result = fewerTyped(pages, random);
    const kinds = result.map((p) => (p.kind === 'exercise' ? p.exercise.kind : p.kind));
    expect(kinds).toEqual(['build', 'build', 'translate']);
    const first = result[0].kind === 'exercise' ? result[0].exercise : null;
    if (first?.kind !== 'build') throw new Error('not built');
    // Its own words plus wrong ones from the other answers, but never 저는.
    expect(first.tiles).toEqual(expect.arrayContaining(['지금', '가요']));
    expect(first.tiles).not.toContain('저는');
    expect(first.tiles.length).toBe(4);
    expect(sentenceMatches(['저는', '지금', '가요'], first.answer, first.alternatives)).toBe(true);
  });

  it('leaves a session with one translation as it is', () => {
    const pages = [page(translate('Ich gehe jetzt.', '지금 가요'))];
    expect(fewerTyped(pages, random)).toEqual(pages);
  });
});

describe('withFreeTalk', () => {
  const talk = (line: string): Exercise => ({
    kind: 'talk',
    itemId: 'i',
    scenario: 's',
    partner: 'p',
    line,
    lineTranslation: '',
    answers: ['네'],
    hint: 'h',
  });
  const isFree = (p: FlowPage) =>
    p.kind === 'exercise' && p.exercise.kind === 'talk' && p.exercise.free === true;

  it('marks only the last conversation turn as free', () => {
    const pages = [page(talk('a')), page(translate('x', '가요')), page(talk('b')), page(talk('c'))];
    const result = withFreeTalk(pages);
    expect(result.map(isFree)).toEqual([false, false, false, true]);
    // The input stays as it was.
    expect(pages.some(isFree)).toBe(false);
  });

  it('leaves a session without a conversation alone', () => {
    const pages = [page(translate('x', '가요'))];
    expect(withFreeTalk(pages)).toEqual(pages);
  });
});
