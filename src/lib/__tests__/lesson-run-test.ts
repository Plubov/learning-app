import { isLessonRun, type LessonDrill, type LessonRun, type StoredConversation } from '@/lib/course-content';
import type { FlowPage } from '@/lib/lesson-flow';
import {
  buildLessonRun,
  extraPracticeRun,
  reviewStopRun,
  startMode,
  teachUnits,
  type RunSource,
} from '@/lib/lesson-run';

import { lessonRunOf, validateLessonContent } from '../../../supabase/functions/_shared/course-schemas';

/**
 * A lesson written in the nested form (exercises inside units, review, test)
 * as the AI writes it: one flat list of exercises, each with its part.
 */
function asWritten({ units, review, test, ...rest }: Record<string, unknown>): Record<string, unknown> {
  type Nested = { exercises?: unknown[] } & Record<string, unknown>;
  const mark = (part: string, list: unknown) =>
    ((list as Record<string, unknown>[] | undefined) ?? []).map((exercise) => ({ part, ...exercise }));
  return {
    ...rest,
    units: (units as Nested[]).map(({ exercises: _exercises, ...unit }) => unit),
    exercises: [
      ...(units as Nested[]).flatMap((unit) => mark('unit', unit.exercises)),
      ...mark('review', review),
      ...mark('test', test),
    ],
  };
}


const drill = (term: string, prompt: string, overrides: Partial<LessonDrill> = {}): LessonDrill => ({
  term,
  kind: 'gap',
  prompt,
  options: [],
  answer: term,
  alternatives: [],
  translation: '',
  explanation: '',
  ...overrides,
});

const run: LessonRun = {
  version: 3,
  lang: 'en',
  units: [
    {
      term: '물',
      style: 'word',
      title: '',
      parts: [],
      example: { text: '물 주세요.', note: 'Water, please.' },
      exercises: [drill('물', '___ 주세요.')],
    },
    {
      term: '-요',
      style: 'idea',
      title: 'Polite endings',
      parts: [{ text: 'Add 요 to be polite.', target: false }],
      example: { text: '좋아요.', note: 'Good.' },
      exercises: [drill('-요', '좋아___.'), drill('-요', 'Good.', { kind: 'translate', answer: '좋아요.' })],
    },
  ],
  review: [drill('물', 'r1 ___'), drill('-요', 'r2 ___'), drill('물', 'r3 ___')],
  test: [drill('물', 't1 ___'), drill('-요', 't2 ___'), drill('물', 't3 ___')],
};

const conversation: StoredConversation = {
  scenario: 'At a café',
  partner: 'Barista',
  turns: [
    {
      item_id: 'water',
      partner: '뭐 드릴까요?',
      partner_translation: 'What would you like?',
      answers: ['물 주세요'],
      hint: 'Ask for water.',
    },
    {
      item_id: 'gone',
      partner: '네.',
      partner_translation: 'Sure.',
      answers: ['감사합니다'],
      hint: 'Thank them.',
    },
  ],
};

const source: RunSource = {
  explanation: run,
  items: [
    { id: 'water', term: '물', meaning: 'water', notes: null, proficiency: 0 },
    { id: 'polite', term: '-요', meaning: 'polite ending', notes: 'After verbs.', proficiency: 0 },
  ],
  practice: null,
  conversation,
  targetLang: 'ko',
};

/** A fixed "random" number, so the mixed order is the same in every run of the tests. */
const fixed = () => 0;

const kinds = (pages: FlowPage[]) =>
  pages.map((page) =>
    page.kind === 'exercise'
      ? `${page.test ? 'test:' : ''}${page.exercise.kind}`
      : page.kind === 'phase'
        ? page.phase
        : page.kind,
  );

describe('buildLessonRun', () => {
  test('the first time: each item taught and used at once, then repetition with the conversation, then the test', () => {
    const pages = buildLessonRun(source, 'full', fixed);
    expect(kinds(pages)).toEqual([
      'teach',
      'gap',
      'teach',
      'gap',
      'translate',
      'practice',
      'gap',
      'gap',
      'talk',
      'gap',
      'test',
      'test:gap',
      'test:gap',
      'test:gap',
    ]);
  });

  test('a turn about an item not in the lesson is left out', () => {
    const talks = buildLessonRun(source, 'full', fixed).filter(
      (page) => page.kind === 'exercise' && page.exercise.kind === 'talk',
    );
    expect(talks).toHaveLength(1);
  });

  test('teaches in the order of the units, with the stored style', () => {
    const teach = buildLessonRun(source, 'teach', fixed).flatMap((page) =>
      page.kind === 'teach' ? [page.unit] : [],
    );
    expect(teach.map((unit) => [unit.itemId, unit.style])).toEqual([
      ['water', 'word'],
      ['polite', 'idea'],
    ]);
  });

  test('"Teach me again" is only the introduction', () => {
    expect(kinds(buildLessonRun(source, 'teach', fixed))).toEqual([
      'teach',
      'gap',
      'teach',
      'gap',
      'translate',
    ]);
  });

  test('practising again: no introduction, the unit exercises join the repetition, then the test', () => {
    const pages = buildLessonRun(source, 'practice', fixed);
    expect(pages.some((page) => page.kind === 'teach')).toBe(false);
    expect(pages[0]).toEqual({ kind: 'phase', phase: 'practice' });
    // 3 review + 3 unit exercises + 1 turn, then the test.
    expect(pages.filter((page) => page.kind === 'exercise' && !page.test)).toHaveLength(7);
    expect(pages.filter((page) => page.kind === 'exercise' && page.test)).toHaveLength(3);
  });

  test('translate exercises are dropped outside language courses', () => {
    const pages = buildLessonRun({ ...source, targetLang: null, conversation: null }, 'teach', fixed);
    expect(kinds(pages)).toEqual(['teach', 'gap', 'teach', 'gap']);
  });
});

describe('teachUnits', () => {
  test('falls back to a word card for an item without a unit', () => {
    const units = teachUnits({ explanation: { ...run, units: [run.units[0]] }, items: source.items });
    expect(units.get('polite')).toEqual({
      itemId: 'polite',
      term: '-요',
      meaning: 'polite ending',
      style: 'word',
      title: '',
      parts: [{ text: 'After verbs.', target: false }],
      example: null,
    });
  });
});

describe('extraPracticeRun', () => {
  test('the new questions with the conversation in the middle, no test', () => {
    const practice = {
      questions: [
        { ...drill('물', 'a ___'), item_id: 'water' },
        { ...drill('물', 'b ___'), item_id: 'water' },
      ],
    };
    const pages = extraPracticeRun({ ...source, practice }, fixed);
    expect(kinds(pages)).toEqual(['gap', 'talk', 'gap']);
  });
});

describe('from AI output to a lesson run', () => {
  const question = (item: number, kind: string, prompt: string, answer: string) => ({
    item,
    kind,
    prompt,
    options: [],
    answer,
    alternatives: [],
    translation: '',
    explanation: '',
  });
  const written = {
    lang: 'en',
    items: [
      { kind: 'vocab', term: '물', meaning: 'water', notes: '' },
      { kind: 'grammar', term: '-요', meaning: 'polite ending', notes: '' },
    ],
    units: [
      {
        item: 1,
        style: 'idea',
        title: 'Polite endings',
        parts: [{ text: 'Add 요 to be polite.', target: false }],
        example: { text: '좋아요.', note: 'Good.' },
        exercises: [question(1, 'gap', '좋아___.', '요')],
      },
      {
        item: 0,
        style: 'word',
        title: '',
        parts: [],
        example: { text: '물 주세요.', note: 'Water, please.' },
        exercises: [question(0, 'translate', 'Water, please.', '물 주세요.')],
      },
    ],
    review: [
      question(0, 'gap', '___ 주세요.', '물'),
      question(1, 'gap', '좋아___.', '요'),
      question(0, 'gap', '___ 마셔요.', '물'),
    ],
    test: [
      question(0, 'gap', '물 ___.', '주세요'),
      question(1, 'gap', '좋아___.', '요'),
      question(0, 'gap', '___ 주세요.', '물'),
    ],
  };

  test('a validated lesson becomes a run the app plays from the introduction', () => {
    const validated = validateLessonContent(asWritten(written), 'language');
    if (!validated.ok) throw new Error(validated.error);
    const stored = lessonRunOf(validated.value);
    expect(isLessonRun(stored)).toBe(true);
    // The units name their items by term, in the order AI chose.
    expect(stored.units.map((unit) => unit.term)).toEqual(['-요', '물']);
    expect(stored.test[0].term).toBe('물');

    const items = [
      { id: 'water', term: '물', meaning: 'water', notes: null, proficiency: 0 },
      { id: 'polite', term: '-요', meaning: 'polite ending', notes: null, proficiency: 0 },
    ];
    const pages = buildLessonRun(
      { ...source, explanation: stored, items, conversation: null },
      'full',
      fixed,
    );
    expect(kinds(pages).slice(0, 4)).toEqual(['teach', 'gap', 'teach', 'translate']);
    expect(pages.filter((page) => page.kind === 'exercise' && page.test)).toHaveLength(3);
  });
});

describe('startMode', () => {
  it('runs the whole lesson until its guided part was finished', () => {
    expect(startMode({ started: false, learned: false, completed: false })).toBe('full');
    expect(startMode({ started: true, learned: false, completed: false })).toBe('full');
  });

  it('practises again afterwards', () => {
    expect(startMode({ started: true, learned: true, completed: false })).toBe('practice');
    expect(startMode({ started: true, learned: false, completed: true })).toBe('practice');
  });
});

describe('reviewStopRun', () => {
  const items = ['a', 'b', 'c', 'd', 'e'].map((term, i) => ({
    id: `i${i}`,
    kind: 'word',
    term,
    meaning: `m${i}`,
    notes: null,
    proficiency: i / 10,
    lessonId: i < 3 ? 'L1' : 'L2',
  }));

  it('looks back at the words first, then has exercises, and knows each item’s lesson', () => {
    const run = reviewStopRun({ items, questions: [], targetLang: null }, () => 0.3);
    expect(run.pages[0].kind).toBe('words');
    expect(run.pages.slice(1).every((p) => p.kind === 'exercise')).toBe(true);
    expect(run.lessonOf.get('i4')).toBe('L2');
  });

  it('knows an item the learner added as one without a lesson', () => {
    const added = items.map((item) => (item.id === 'i0' ? { ...item, lessonId: null } : item));
    const run = reviewStopRun({ items: added, questions: [], targetLang: null }, () => 0.3);
    expect(run.lessonOf.get('i0')).toBeNull();
    expect(run.lessonOf.get('unknown')).toBeUndefined();
  });

  it('is empty when there is nothing to review', () => {
    expect(reviewStopRun({ items: [], questions: [], targetLang: null }).pages).toEqual([]);
  });
});
