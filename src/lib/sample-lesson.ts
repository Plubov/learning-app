/**
 * A sample lesson in the shape AI writes since 2026-12-11, for the design
 * preview (/dev-preview): it runs the whole lesson without sign-in or AI,
 * and records nothing.
 */
import { glossWords, type LessonDrill, type LessonRun, type StoredConversation } from '@/lib/course-content';
import type { RunSource } from '@/lib/lesson-run';

const drill = (
  term: string,
  fields: Partial<LessonDrill> & Pick<LessonDrill, 'kind' | 'prompt' | 'answer'>,
) => ({
  term,
  options: [],
  alternatives: [],
  translation: '',
  explanation: '',
  ...fields,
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
      exercises: [
        drill('물', {
          kind: 'gap',
          prompt: '___ 주세요.',
          answer: '물',
          translation: 'Water, please.',
          explanation: '물 is water.',
        }),
      ],
    },
    {
      term: '커피',
      style: 'word',
      title: '',
      parts: [],
      example: { text: '커피 주세요.', note: 'Coffee, please.' },
      exercises: [
        drill('커피', {
          kind: 'build',
          prompt: 'Coffee, please.',
          answer: '커피 주세요.',
          options: ['물', '차'],
          explanation: '주세요 after the thing you want.',
        }),
      ],
    },
    {
      term: '-을/를',
      style: 'idea',
      title: 'Marking the object',
      parts: [
        { text: 'Put ', target: false },
        { text: '을', target: true },
        { text: ' after a consonant and ', target: false },
        { text: '를', target: true },
        { text: ' after a vowel to mark what you act on.', target: false },
      ],
      example: { text: '저는 커피를 마셔요.', note: 'I drink coffee.' },
      exercises: [
        drill('-을/를', {
          kind: 'gap',
          prompt: '저는 물___ 마셔요.',
          answer: '을',
          translation: 'I drink water.',
          explanation: '물 ends in a consonant, so 을.',
        }),
        drill('-을/를', {
          kind: 'translate',
          prompt: 'I drink coffee.',
          answer: '저는 커피를 마셔요.',
          alternatives: ['커피를 마셔요.'],
          explanation: '커피 ends in a vowel, so 를.',
        }),
      ],
    },
  ],
  review: [
    drill('물', { kind: 'translate', prompt: 'Water, please.', answer: '물 주세요.', explanation: '' }),
    drill('커피', {
      kind: 'gap',
      prompt: '___ 주세요.',
      answer: '커피',
      translation: 'Coffee, please.',
      explanation: '',
    }),
    drill('-을/를', {
      kind: 'build',
      prompt: 'I drink water.',
      answer: '저는 물을 마셔요.',
      options: ['를', '커피'],
      explanation: '',
    }),
    drill('-을/를', {
      kind: 'gap',
      prompt: '커피___ 마셔요.',
      answer: '를',
      translation: 'I drink coffee.',
      explanation: '',
    }),
  ],
  test: [
    drill('커피', { kind: 'translate', prompt: 'Coffee, please.', answer: '커피 주세요.', explanation: '' }),
    drill('-을/를', {
      kind: 'translate',
      prompt: 'I drink water.',
      answer: '저는 물을 마셔요.',
      alternatives: ['물을 마셔요.'],
      explanation: '',
    }),
    drill('물', {
      kind: 'gap',
      prompt: '___ 주세요.',
      answer: '물',
      translation: 'Water, please.',
      explanation: '',
    }),
  ],
};

const conversation: StoredConversation = {
  scenario: 'You order at a café.',
  partner: 'Barista',
  turns: [
    {
      item_id: 'coffee',
      partner: '뭐 드릴까요?',
      partner_translation: 'What can I get you?',
      answers: ['커피 주세요', '커피 한 잔 주세요'],
      hint: 'Ask for a coffee.',
    },
    {
      item_id: 'water',
      partner: '다른 건요?',
      partner_translation: 'Anything else?',
      answers: ['물 주세요', '물도 주세요'],
      hint: 'Ask for water too.',
    },
  ],
};

export const SAMPLE_LESSON: RunSource = {
  explanation: run,
  items: [
    { id: 'water', term: '물', meaning: 'water', notes: null, proficiency: 0 },
    { id: 'coffee', term: '커피', meaning: 'coffee', notes: null, proficiency: 0 },
    { id: 'object', term: '-을/를', meaning: 'object particle', notes: null, proficiency: 0 },
  ],
  practice: null,
  conversation,
  targetLang: 'ko',
};

/**
 * Word translations for the sample lesson's sentences (the design preview
 * shows tapping a word without the database or AI). A word missing here
 * shows "No translation found".
 */
const SAMPLE_GLOSS_WORDS: Record<string, string> = {
  물: 'water',
  커피: 'coffee',
  주세요: 'please give',
  을: 'object particle',
  를: 'object particle',
  저는: 'I (topic)',
  커피를: 'coffee (object)',
  마셔요: 'drink (polite)',
  뭐: 'what',
  드릴까요: 'shall I give you',
  다른: 'other',
  건요: 'thing (and…?)',
};

export function sampleGlosses(sentences: readonly string[]): Map<string, { word: string; gloss: string }[]> {
  return new Map(
    sentences.map((sentence) => [
      sentence,
      glossWords(sentence).flatMap((word) =>
        SAMPLE_GLOSS_WORDS[word] ? [{ word, gloss: SAMPLE_GLOSS_WORDS[word] }] : [],
      ),
    ]),
  );
}
