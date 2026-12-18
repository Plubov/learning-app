import {
  validateAnswerCheck,
  validateConversation,
  validateCoursePlan,
  validateHomeworkCheck,
  validateMaterialReading,
  lessonContentSchema,
  validateLessonContent,
  keepsTerms,
  lessonRunOf,
  validatePractice,
  validateTutorReply,
} from '../../../supabase/functions/_shared/course-schemas';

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


function plan(overrides: Record<string, unknown> = {}) {
  return {
    title: ' Korean basics ',
    summary: 'From Hangul to simple sentences.',
    subject: 'language',
    target_lang: 'KO',
    scheduled: true,
    stages: [
      { title: 'Foundations', outcome: 'Read and greet.' },
      { title: 'Sentences', outcome: 'Build simple sentences.' },
    ],
    lessons: [
      { title: 'Greetings', summary: 'Hello and goodbye.', objectives: ['Greet politely'], week: 1, stage: 0 },
      { title: 'Topic particle', summary: '은/는.', objectives: ['Mark the topic'], week: 2, stage: 1 },
    ],
    ...overrides,
  };
}

describe('validateCoursePlan', () => {
  it('accepts a good plan and cleans its text', () => {
    const result = validateCoursePlan(plan());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.title).toBe('Korean basics');
    expect(result.value.target_lang).toBe('ko');
    expect(result.value.lessons).toHaveLength(2);
  });

  it('normalises text to NFC', () => {
    const result = validateCoursePlan(plan({ title: '한국어'.normalize('NFD') }));
    expect(result.ok && result.value.title).toBe('한국어');
  });

  it('drops target_lang for subjects that are not a language', () => {
    const result = validateCoursePlan(plan({ subject: 'science', target_lang: 'ko' }));
    expect(result.ok && result.value.target_lang).toBe('');
  });

  it.each([
    ['a language course without a language code', { target_lang: '' }],
    ['an unknown subject', { subject: 'cooking' }],
    ['no lessons', { lessons: [] }],
    ['an empty title', { title: '  ' }],
    ['a lesson pointing at a missing stage', {
      lessons: [{ title: 'A', summary: 'B', objectives: ['C'], week: 1, stage: 2 }],
    }],
    ['weeks going backwards', {
      lessons: [
        { title: 'A', summary: 'B', objectives: ['C'], week: 2, stage: 0 },
        { title: 'D', summary: 'E', objectives: ['F'], week: 1, stage: 0 },
      ],
    }],
    ['a lesson without objectives', {
      lessons: [{ title: 'A', summary: 'B', objectives: [], week: 1, stage: 0 }],
    }],
    ['a fractional week', {
      lessons: [{ title: 'A', summary: 'B', objectives: ['C'], week: 1.5, stage: 0 }],
    }],
  ])('rejects %s', (_name, overrides) => {
    expect(validateCoursePlan(plan(overrides)).ok).toBe(false);
  });

  it('rejects weeks before the first allowed week of a re-plan', () => {
    expect(validateCoursePlan(plan(), 2).ok).toBe(false);
    expect(validateCoursePlan(plan(), 1).ok).toBe(true);
  });

  it('ignores the weeks of a plan without a schedule', () => {
    const lessons = [
      { title: 'A', summary: 'B', objectives: ['C'], week: 5, stage: 0 },
      { title: 'D', summary: 'E', objectives: ['F'], week: 0, stage: 0 },
    ];
    const result = validateCoursePlan(plan({ scheduled: false, lessons }), 3);
    expect(result.ok && result.value.scheduled).toBe(false);
    expect(result.ok && result.value.lessons.map((l) => l.week)).toEqual([3, 3]);
  });

  it('rejects a plan that does not say whether it is scheduled', () => {
    expect(validateCoursePlan(plan({ scheduled: undefined })).ok).toBe(false);
  });

  it('rejects values that are not objects', () => {
    expect(validateCoursePlan(null).ok).toBe(false);
    expect(validateCoursePlan('plan').ok).toBe(false);
    expect(validateCoursePlan([]).ok).toBe(false);
  });
});

describe('validateLessonContent', () => {
  const gap = (item: number) => ({
    item,
    kind: 'gap',
    prompt: '선생님, ____!',
    options: [],
    answer: '안녕하세요',
    alternatives: [],
    translation: 'Hello, teacher!',
    explanation: '',
  });
  const translate = (item: number) => ({
    item,
    kind: 'translate',
    prompt: 'Hello, teacher!',
    options: [],
    answer: '선생님, 안녕하세요!',
    alternatives: ['안녕하세요, 선생님!'],
    translation: '',
    explanation: '',
  });
  const build = (item: number) => ({
    item,
    kind: 'build',
    prompt: 'Hello, teacher!',
    options: ['학생'],
    answer: '선생님, 안녕하세요!',
    alternatives: [],
    translation: '',
    explanation: '',
  });
  const content = {
    lang: 'EN',
    items: [
      { kind: 'vocab', term: '안녕하세요', meaning: 'hello', notes: '' },
      { kind: 'grammar', term: '-요', meaning: 'polite ending', notes: 'Added to verbs.' },
    ],
    units: [
      {
        item: 0,
        style: 'word',
        title: 'ignored for words',
        parts: [],
        example: { text: '안녕하세요!'.normalize('NFD'), note: ' Hello! ' },
        exercises: [gap(0)],
      },
      {
        item: 1,
        style: 'idea',
        title: ' Polite endings ',
        parts: [
          { text: 'Add ', target: false },
          { text: '요', target: true },
          { text: ' to be polite.', target: false },
        ],
        example: { text: '좋아요.', note: 'Good.' },
        exercises: [build(1), gap(1)],
      },
    ],
    review: [gap(0), build(1), gap(1)],
    test: [translate(0), gap(1), build(1)],
  };

  it('keepsTerms: accepts the same terms in any order and case, spelled as stored', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    if (!result.ok) throw new Error(result.error);
    const stored = ['-요', '안녕하세요'.normalize('NFD')];
    const kept = keepsTerms(result.value, stored);
    expect(kept.ok && kept.value.items.map((item) => item.term)).toEqual(['안녕하세요'.normalize('NFD'), '-요']);
    // The run built from it names every unit by the stored term.
    expect(kept.ok && lessonRunOf(kept.value).units.map((unit) => unit.term)).toEqual(['안녕하세요'.normalize('NFD'), '-요']);
  });

  it('keepsTerms: a term written in another case gets the stored spelling', () => {
    const written = { ...content, items: [{ ...content.items[0], term: 'Hello' }, content.items[1]] };
    const result = validateLessonContent(asWritten(written), 'language');
    if (!result.ok) throw new Error(result.error);
    const kept = keepsTerms(result.value, ['hello', '-요']);
    expect(kept.ok && kept.value.items[0].term).toBe('hello');
  });

  it('keepsTerms: rejects a missing or an added term', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    if (!result.ok) throw new Error(result.error);
    const missing = keepsTerms(result.value, ['안녕하세요', '-요', '감사합니다']);
    expect(!missing.ok && missing.error).toContain('missing: 감사합니다');
    const added = keepsTerms(result.value, ['안녕하세요']);
    expect(!added.ok && added.error).toContain('new: -요');
  });

  it('accepts a good lesson', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    expect(result.ok && result.value.items).toHaveLength(2);
    expect(result.ok && result.value.units.map((unit) => unit.style)).toEqual(['word', 'idea']);
  });

  it('keeps the spaces inside parts and cleans the rest', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    expect(result.ok && result.value.lang).toBe('en');
    expect(result.ok && result.value.units[1].title).toBe('Polite endings');
    expect(result.ok && result.value.units[1].parts[2]).toEqual({ text: ' to be polite.', target: false });
    expect(result.ok && result.value.units[0].example).toEqual({ text: '안녕하세요!', note: 'Hello!' });
  });

  it('gives a word no headline: the word is its own', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    expect(result.ok && result.value.units[0].title).toBe('');
  });

  it('writes the gap the same way every time and keeps other right answers', () => {
    const result = validateLessonContent(asWritten(content), 'language');
    expect(result.ok && result.value.units[0].exercises[0].prompt).toBe('선생님, ___!');
    expect(result.ok && result.value.test[0].alternatives).toEqual(['안녕하세요, 선생님!']);
  });

  it('keeps only the first sentence translation in a lesson', () => {
    const tooMany = { ...content, review: [...content.review, translate(1)] };
    const result = validateLessonContent(asWritten(tooMany), 'language');
    expect(result.ok && result.value.review.map((e) => e.kind)).toEqual(['gap', 'build', 'gap']);
    expect(result.ok && result.value.test[0].kind).toBe('translate');
  });

  it('drops surplus exercises instead of rejecting the lesson', () => {
    const many = {
      ...content,
      units: [content.units[0], { ...content.units[1], exercises: [build(1), gap(1), gap(1)] }],
      review: Array.from({ length: 12 }, () => gap(0)),
    };
    const result = validateLessonContent(asWritten(many), 'language');
    expect(result.ok && result.value.units[1].exercises).toHaveLength(2);
    expect(result.ok && result.value.review).toHaveLength(10);
  });

  it('still rejects too few exercises', () => {
    const result = validateLessonContent(asWritten({ ...content, review: [gap(0)] }), 'language');
    expect(!result.ok && result.error).toMatch(/with part "review" are needed, not 1/);
  });

  it('keeps other right sentences of a built sentence', () => {
    const withOther = {
      ...content,
      review: content.review.map((e) => (e.kind === 'build' ? { ...e, alternatives: ['안녕하세요, 선생님!'] } : e)),
    };
    const result = validateLessonContent(asWritten(withOther), 'language');
    expect(result.ok && result.value.review[1].alternatives).toEqual(['안녕하세요, 선생님!']);
  });

  it('marks no text as the language being learned outside language courses', () => {
    const typed = (item: number) => ({ item, kind: 'typed', prompt: 'Which law?', options: [], answer: 'Inertia', explanation: '' });
    const science = {
      ...content,
      items: [
        { kind: 'fact', term: 'Inertia', meaning: 'x', notes: '' },
        { kind: 'concept', term: 'Force', meaning: 'y', notes: '' },
      ],
      units: [
        { ...content.units[0], exercises: [typed(0)] },
        { ...content.units[1], exercises: [typed(1)] },
      ],
      review: [typed(0), typed(1), typed(0)],
      test: [typed(1), typed(0), typed(1)],
    };
    const result = validateLessonContent(asWritten(science), 'science');
    expect(result.ok && result.value.units[1].parts.some((part) => part.target)).toBe(false);
  });

  const [word, idea] = content.units;
  it.each([
    ['a missing unit', { units: [word] }],
    ['two units for one item', { units: [word, { ...idea, item: 0, exercises: [gap(0)] }] }],
    ['a unit whose exercise is about another item', { units: [word, { ...idea, exercises: [gap(0)] }] }],
    ['a unit without exercises', { units: [word, { ...idea, exercises: [] }] }],
    ['an idea without a sentence', { units: [word, { ...idea, parts: [] }] }],
    ['an idea without a headline', { units: [word, { ...idea, title: ' ' }] }],
    ['a sentence that is too long', { units: [word, { ...idea, parts: [{ text: 'x'.repeat(201), target: false }] }] }],
    ['a unit without an example', { units: [word, { ...idea, example: { text: '', note: '' } }] }],
    ['an unknown style', { units: [word, { ...idea, style: 'story' }] }],
    ['a passive choice question', { review: [...content.review, { ...gap(0), kind: 'choice', options: ['a', 'b', 'c'], answer: 'a' }] }],
    ['a gap without its gap', { review: [...content.review, { ...gap(0), prompt: '선생님, 안녕하세요!' }] }],
    ['too short a review', { review: [gap(0)] }],
    ['too short a test', { test: [gap(0), gap(1)] }],
    ['a language name instead of a code', { lang: 'English' }],
  ])('rejects %s', (_name, overrides) => {
    expect(validateLessonContent(asWritten({ ...content, ...overrides }), 'language').ok).toBe(false);
  });

  it('rejects an exercise without its part', () => {
    const written = asWritten(content) as { exercises: Record<string, unknown>[] };
    const [first, ...rest] = written.exercises;
    const { part: _part, ...unmarked } = first;
    expect(validateLessonContent({ ...written, exercises: [unmarked, ...rest] }, 'language').ok).toBe(false);
  });

  it('keeps the schema small: the exercise object appears once', () => {
    // The AI service compiles the schema into a grammar with a size limit; nesting
    // the exercise object in units, review and test exceeded it (2026-12-11).
    for (const subject of ['language', 'science', 'general'] as const) {
      const schema = JSON.stringify(lessonContentSchema(subject));
      expect(schema.match(/"explanation":/g)).toHaveLength(1);
    }
  });

  it('rejects item kinds that do not fit the subject', () => {
    expect(validateLessonContent(asWritten(content), 'science').ok).toBe(false);
  });

  it('rejects a term the deck already has, whatever its encoding or case', () => {
    expect(validateLessonContent(asWritten(content), 'language', ['안녕하세요'.normalize('NFD')]).ok).toBe(false);
  });

  it('rejects the same term twice in one lesson', () => {
    const twice = { ...content, items: [content.items[0], content.items[0]] };
    expect(validateLessonContent(asWritten(twice), 'language').ok).toBe(false);
  });

  it('rejects a lesson without items', () => {
    expect(validateLessonContent(asWritten({ ...content, items: [], units: [] }), 'language').ok).toBe(false);
  });
});

describe('validatePractice', () => {
  const choice = {
    item: 0,
    kind: 'choice',
    prompt: 'A ball keeps rolling on ice. Why?',
    options: ['inertia', 'friction', 'gravity'],
    answer: 'inertia',
    explanation: 'Nothing slows it down.',
  };
  const typed = { item: 1, kind: 'typed', prompt: 'Unit of force?', options: [], answer: 'newton', explanation: '' };

  it('accepts choice and typed questions outside language courses', () => {
    const result = validatePractice({ questions: [choice, typed] }, 2, 'science');
    expect(result.ok && result.value.questions.map((q) => q.kind)).toEqual(['choice', 'typed']);
  });

  it('ignores options on a typed question and keeps its other answers', () => {
    const result = validatePractice(
      { questions: [{ ...typed, options: ['x'], alternatives: ['N', 'newton'] }] },
      2,
      'science',
    );
    expect(result.ok && result.value.questions[0].options).toEqual([]);
    expect(result.ok && result.value.questions[0].alternatives).toEqual(['N']);
  });

  it('allows only active kinds in language courses', () => {
    expect(validatePractice({ questions: [choice] }, 2).ok).toBe(false);
    expect(validatePractice({ questions: [typed] }, 2).ok).toBe(false);
  });

  it.each([
    ['an answer that is not an option', { ...choice, answer: 'wine' }],
    ['repeated options', { ...choice, options: ['inertia', 'inertia', 'gravity'] }],
    ['too few options', { ...choice, options: ['inertia', 'friction'] }],
    ['an item that does not exist', { ...choice, item: 2 }],
    ['a negative item', { ...choice, item: -1 }],
    ['an unknown kind', { ...choice, kind: 'essay' }],
    ['an empty prompt', { ...choice, prompt: '' }],
  ])('rejects %s', (_name, question) => {
    expect(validatePractice({ questions: [question] }, 2, 'science').ok).toBe(false);
  });

  describe('build questions', () => {
    const build = {
      item: 0,
      kind: 'build',
      prompt: 'Water, please.',
      options: ['차', '물', '밥'],
      answer: '물 주세요.',
      explanation: '',
    };

    it('accepts a sentence and drops wrong words that are in it', () => {
      const result = validatePractice({ questions: [build] }, 2);
      expect(result.ok && result.value.questions[0].options).toEqual(['차', '밥']);
    });

    it.each([
      ['a one-word answer', { ...build, answer: '물' }],
      ['a wrong "word" made of two words', { ...build, options: ['차 한 잔'] }],
    ])('rejects %s', (_name, question) => {
      expect(validatePractice({ questions: [question] }, 2).ok).toBe(false);
    });

    it('rejects them outside language courses', () => {
      expect(validatePractice({ questions: [build] }, 2, 'science').ok).toBe(false);
    });
  });

  describe('gap questions', () => {
    const gap = {
      item: 1,
      kind: 'gap',
      prompt: '저는 ____ 마셔요.',
      options: ['ignored'],
      answer: '물을',
      alternatives: ['물을', '물'],
      translation: 'I drink water.',
      explanation: '을 marks the object.',
    };

    it('accept one gap and write it the same way every time', () => {
      const result = validatePractice({ questions: [gap] }, 2);
      expect(result.ok && result.value.questions[0].prompt).toBe('저는 ___ 마셔요.');
      expect(result.ok && result.value.questions[0].options).toEqual([]);
      expect(result.ok && result.value.questions[0].alternatives).toEqual(['물']);
    });

    it('are allowed outside language courses', () => {
      const science = { ...gap, prompt: 'F = m · ___', answer: 'a', alternatives: [], translation: '' };
      expect(validatePractice({ questions: [science] }, 2, 'science').ok).toBe(true);
    });

    it.each([
      ['no gap', { ...gap, prompt: '저는 물을 마셔요.' }],
      ['two gaps', { ...gap, prompt: '___는 ___ 마셔요.' }],
      ['an answer that is too long', { ...gap, answer: 'x'.repeat(61) }],
    ])('reject %s', (_name, question) => {
      expect(validatePractice({ questions: [question] }, 2).ok).toBe(false);
    });
  });

  describe('translate questions', () => {
    const translate = {
      item: 0,
      kind: 'translate',
      prompt: 'I drink water.',
      options: [],
      answer: '저는 물을 마셔요.',
      alternatives: ['물을 마셔요.'],
      explanation: '',
    };

    it('accept a sentence with other right translations', () => {
      const result = validatePractice({ questions: [translate] }, 2);
      expect(result.ok && result.value.questions[0].alternatives).toEqual(['물을 마셔요.']);
    });

    it('accept questions without alternatives', () => {
      const { alternatives: _unused, ...bare } = translate;
      const result = validatePractice({ questions: [bare] }, 2);
      expect(result.ok && result.value.questions[0].alternatives).toEqual([]);
    });

    it('reject a whole paragraph', () => {
      const long = { ...translate, answer: Array.from({ length: 16 }, () => '물').join(' ') };
      expect(validatePractice({ questions: [long] }, 2).ok).toBe(false);
    });

    it('reject them outside language courses', () => {
      expect(validatePractice({ questions: [translate] }, 2, 'science').ok).toBe(false);
    });
  });

  it('accepts questions written before the translation field', () => {
    const result = validatePractice({ questions: [choice] }, 2, 'science');
    expect(result.ok && result.value.questions[0].translation).toBe('');
  });

  it('rejects practice without questions', () => {
    expect(validatePractice({ questions: [] }, 2).ok).toBe(false);
  });
});

describe('validateConversation', () => {
  const turn = {
    item: 0,
    partner: '뭐 드릴까요?',
    partner_translation: 'What can I get you?',
    answers: ['물 주세요', '물 한 잔 주세요'],
    hint: 'Ask for water.',
  };
  const conversation = { scenario: ' At a café ', partner: 'Barista', turns: [turn, turn, turn] };

  it('accepts a conversation and cleans its text', () => {
    const result = validateConversation(conversation, 2);
    expect(result.ok && result.value.scenario).toBe('At a café');
    expect(result.ok && result.value.turns).toHaveLength(3);
  });

  it.each([
    ['too few turns', { ...conversation, turns: [turn, turn] }],
    ['a turn without answers', { ...conversation, turns: [turn, turn, { ...turn, answers: [] }] }],
    ['the same answer twice', { ...conversation, turns: [turn, turn, { ...turn, answers: ['물', '물'] }] }],
    ['an item that does not exist', { ...conversation, turns: [turn, turn, { ...turn, item: 2 }] }],
    ['a turn without a hint', { ...conversation, turns: [turn, turn, { ...turn, hint: '' }] }],
  ])('rejects %s', (_name, value) => {
    expect(validateConversation(value, 2).ok).toBe(false);
  });
});

describe('validateTutorReply', () => {
  it('accepts a reply with and without a plan change', () => {
    expect(validateTutorReply({ reply: 'Yes.', plan_change: '' }).ok).toBe(true);
    const result = validateTutorReply({ reply: 'Sure.', plan_change: ' Slow down to 2 lessons a week. ' });
    expect(result.ok && result.value.plan_change).toBe('Slow down to 2 lessons a week.');
  });

  it('rejects an empty reply', () => {
    expect(validateTutorReply({ reply: '', plan_change: '' }).ok).toBe(false);
  });
});

describe('validateMaterialReading', () => {
  const reading = { readable: true, title: ' Sheet 4 ', role: 'exercises', text: 'Exercise 1: $x^2$' };

  it('accepts a read file and cleans its title', () => {
    const result = validateMaterialReading(reading);
    expect(result.ok && result.value.title).toBe('Sheet 4');
    expect(result.ok && result.value.readable).toBe(true);
  });

  it('treats a file with no text as unreadable', () => {
    const result = validateMaterialReading({ ...reading, text: '  ' });
    expect(result.ok && result.value.readable).toBe(false);
    const blank = validateMaterialReading({ readable: false, title: '', role: 'notes', text: '' });
    expect(blank.ok && blank.value.readable).toBe(false);
  });

  it('rejects an unknown role and a readable file without a title', () => {
    expect(validateMaterialReading({ ...reading, role: 'video' }).ok).toBe(false);
    expect(validateMaterialReading({ ...reading, title: '' }).ok).toBe(false);
  });
});

describe('validateHomeworkCheck', () => {
  const check = {
    task: 'Differentiate $x^2$.',
    transcription: "f'(x) = 2x",
    steps: [{ text: "f'(x) = 2x", ok: true, comment: '' }],
    verdict: 'correct',
    score: 100,
    summary: 'All right.',
    hint: '',
  };

  it('accepts a graded solution', () => {
    const result = validateHomeworkCheck(check, 'check');
    expect(result.ok && result.value.verdict).toBe('correct');
    expect(result.ok && result.value.score).toBe(100);
  });

  it('never grades a hint', () => {
    const result = validateHomeworkCheck({ ...check, verdict: 'wrong', score: 20 }, 'hint');
    expect(result.ok && result.value.verdict).toBe('open');
    expect(result.ok && result.value.score).toBe(0);
  });

  it('keeps "unreadable" in both modes, with no score and no task needed', () => {
    for (const mode of ['check', 'hint'] as const) {
      const result = validateHomeworkCheck({ ...check, verdict: 'unreadable', score: 50, task: '' }, mode);
      expect(result.ok && result.value.verdict).toBe('unreadable');
      expect(result.ok && result.value.score).toBe(0);
    }
  });

  it.each([
    ['an ungraded check', { ...check, verdict: 'open' }],
    ['a score above 100', { ...check, score: 120 }],
    ['a step without a verdict', { ...check, steps: [{ text: 'x', comment: '' }] }],
    ['an empty summary', { ...check, summary: '' }],
  ])('rejects %s', (_name, value) => {
    expect(validateHomeworkCheck(value, 'check').ok).toBe(false);
  });
});

describe('validateAnswerCheck', () => {
  it('accepts a verdict with feedback', () => {
    expect(validateAnswerCheck({ correct: true, feedback: ' Richtig. ' })).toEqual({
      ok: true,
      value: { correct: true, feedback: 'Richtig.' },
    });
  });

  it('rejects a verdict that is not true or false', () => {
    expect(validateAnswerCheck({ correct: 'yes', feedback: '' }).ok).toBe(false);
    expect(validateAnswerCheck({ feedback: 'x' }).ok).toBe(false);
  });
});
