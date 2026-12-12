import { glossSentences, glossWords, tapPieces } from '@/lib/course-content';
import { validateGlosses } from '../../../supabase/functions/_shared/course-schemas';
import { batchFor, sessionSentences } from '@/lib/glosses';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('glossSentences and glossWords', () => {
  it('finds the Korean sentences, without the translation in brackets', () => {
    expect(glossSentences('저는 학생이에요. (Ich bin Student.)')).toEqual(['저는 학생이에요.']);
    expect(glossSentences('Der Satz 저는 물 und 마셔요!')).toEqual(['저는 물', '마셔요!']);
    expect(glossSentences('Nur Deutsch')).toEqual([]);
  });

  it('gives the words of a sentence without punctuation, each once', () => {
    expect(glossWords('저는 학생이에요. 저는?')).toEqual(['저는', '학생이에요']);
    expect(glossWords('친구는요? (Und dein Freund?)')).toEqual(['친구는요']);
    expect(glossWords('___은/는요?')).toEqual(['은/는요']);
  });
});

describe('tapPieces', () => {
  it('gives the text back unchanged when joined', () => {
    const text = 'Sag 저는 학생이에요. (Ich bin Student.) zu Fremden';
    expect(
      tapPieces(text)
        .map((p) => p.text)
        .join(''),
    ).toBe(text);
  });

  it('marks the Korean words with their sentence and lookup form', () => {
    const tapped = tapPieces('A: 저는 학생이에요.').filter((p) => p.word);
    expect(tapped).toEqual([
      { text: '저는', sentence: '저는 학생이에요.', word: '저는' },
      { text: '학생이에요.', sentence: '저는 학생이에요.', word: '학생이에요' },
    ]);
  });

  it('uses the same sentences as the ones sent for translation', () => {
    const text = '저는 물___ 마셔요. (Ich trinke Wasser.)';
    const sentences = new Set(tapPieces(text).flatMap((p) => (p.sentence ? [p.sentence] : [])));
    expect([...sentences]).toEqual(glossSentences(text));
  });
});

describe('validateGlosses', () => {
  const asked = ['저는 학생이에요.'];

  it('accepts exactly the words sent, in order', () => {
    const value = {
      sentences: [
        {
          words: [
            { word: '저는', gloss: 'ich' },
            { word: '학생이에요', gloss: 'bin Student' },
          ],
        },
      ],
    };
    expect(validateGlosses(value, asked)).toEqual({
      ok: true,
      value: [{ sentence: '저는 학생이에요.', words: value.sentences[0].words }],
    });
  });

  it('rejects words split, changed or missing', () => {
    const split = {
      sentences: [
        {
          words: [
            { word: '저', gloss: 'ich' },
            { word: '는', gloss: 'Thema' },
          ],
        },
      ],
    };
    expect(validateGlosses(split, asked).ok).toBe(false);
    const missing = { sentences: [{ words: [{ word: '저는', gloss: 'ich' }] }] };
    expect(validateGlosses(missing, asked).ok).toBe(false);
    const empty = {
      sentences: [
        {
          words: [
            { word: '저는', gloss: '' },
            { word: '학생이에요', gloss: 'x' },
          ],
        },
      ],
    };
    expect(validateGlosses(empty, asked).ok).toBe(false);
    expect(validateGlosses({ sentences: [] }, asked).ok).toBe(false);
  });
});

describe('validateGlosses with several sentences', () => {
  it('keeps the matching sentences and leaves out a wrong one', () => {
    const value = {
      sentences: [
        {
          words: [
            { word: '저는', gloss: 'ich' },
            { word: '학생이에요', gloss: 'bin Student' },
          ],
        },
        { words: [{ word: '물을', gloss: 'Wasser' }] },
      ],
    };
    const result = validateGlosses(value, ['저는 학생이에요.', '물 주세요.']);
    expect(result.ok && result.value.map((g) => g.sentence)).toEqual(['저는 학생이에요.']);
  });
});

describe('sessionSentences and batchFor', () => {
  it('collects the sentences of the pages, but not answers or options', () => {
    const pages = [
      {
        kind: 'exercise',
        exercise: { prompt: '뭐 드릴까요?', options: ['물', '커피'], answer: '물 주세요.' },
      },
      { kind: 'teach', unit: { example: { text: '커피 주세요.', note: '' } } },
    ];
    expect(sessionSentences(pages)).toEqual(['뭐 드릴까요?', '커피 주세요.']);
  });

  it('asks about the tapped sentence first, then the unknown others', () => {
    expect(batchFor('b', ['a', 'b', 'c', 'd'], new Set(['c']), 3)).toEqual(['b', 'a', 'd']);
    expect(batchFor('b', ['a', 'b', 'c', 'd'], new Set(), 2)).toEqual(['b', 'a']);
  });
});
