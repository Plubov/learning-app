import {
  acceptedAnswers,
  allowedTypos,
  answerCloseness,
  withParticle,
  answersMatch,
  cleanOptionalText,
  cleanText,
  editDistance,
  typedMatches,
} from '@/lib/text';

// 사과 (apple) written as separate jamo letters (NFD) instead of syllables (NFC).
const APPLE_NFC = '사과';
const APPLE_NFD = '사과'.normalize('NFD');

describe('cleanText', () => {
  test('the NFD test string really differs from NFC', () => {
    expect(APPLE_NFD).not.toBe(APPLE_NFC);
    expect(APPLE_NFD.length).toBeGreaterThan(APPLE_NFC.length);
  });

  test('converts Hangul to NFC', () => {
    expect(cleanText(APPLE_NFD)).toBe(APPLE_NFC);
  });

  test('trims surrounding whitespace, including newlines', () => {
    expect(cleanText('  사과 \n')).toBe('사과');
  });

  test('keeps inner spaces', () => {
    expect(cleanText('사과 주스')).toBe('사과 주스');
  });
});

describe('cleanOptionalText', () => {
  test('empty or blank becomes null', () => {
    expect(cleanOptionalText('')).toBeNull();
    expect(cleanOptionalText('   ')).toBeNull();
  });

  test('other text is cleaned', () => {
    expect(cleanOptionalText(` ${APPLE_NFD} `)).toBe(APPLE_NFC);
  });
});

describe('answersMatch', () => {
  test('identical answers match', () => {
    expect(answersMatch('사과', '사과')).toBe(true);
  });

  test('NFD and NFC Hangul match', () => {
    expect(answersMatch(APPLE_NFD, APPLE_NFC)).toBe(true);
  });

  test('surrounding whitespace is ignored', () => {
    expect(answersMatch(' 사과 ', '사과')).toBe(true);
  });

  test('runs of inner whitespace count as one space', () => {
    expect(answersMatch('사과   주스', '사과 주스')).toBe(true);
  });

  test('inner spaces still matter', () => {
    expect(answersMatch('사과주스', '사과 주스')).toBe(false);
  });

  test('Latin letters ignore case', () => {
    expect(answersMatch('Apple', 'apple')).toBe(true);
  });

  test('different words do not match', () => {
    expect(answersMatch('사과', '사과요')).toBe(false);
    expect(answersMatch('물', '불')).toBe(false);
  });

  test('an empty answer does not match', () => {
    expect(answersMatch('', '사과')).toBe(false);
  });
});

describe('answersMatch with alternatives', () => {
  test('either side of a slash is accepted, and both together', () => {
    expect(answersMatch('정말', '정말 / 진짜')).toBe(true);
    expect(answersMatch('진짜', '정말 / 진짜')).toBe(true);
    expect(answersMatch('정말 / 진짜', '정말 / 진짜')).toBe(true);
    expect(answersMatch('정말/진짜', '정말 / 진짜')).toBe(true);
  });

  test('a part of one alternative is not enough', () => {
    expect(answersMatch('정', '정말 / 진짜')).toBe(false);
    expect(answersMatch('정말 진짜', '정말 / 진짜')).toBe(false);
  });

  test('a bracketed addition may be left out', () => {
    expect(answersMatch('덥다', '덥다 (더워요)')).toBe(true);
    expect(answersMatch('덥다 (더워요)', '덥다 (더워요)')).toBe(true);
    expect(answersMatch('더워요', '덥다 (더워요)')).toBe(false);
  });

  test('an optional bracketed word in front may be left out or typed', () => {
    expect(answersMatch('반가워요', '(만나서) 반가워요')).toBe(true);
    expect(answersMatch('만나서 반가워요', '(만나서) 반가워요')).toBe(true);
  });

  test('a placeholder accepts any name', () => {
    expect(answersMatch('저는 카를로스입니다', '저는 [Name]입니다')).toBe(true);
    expect(answersMatch('저는 [Name]입니다', '저는 [Name]입니다')).toBe(true);
    expect(answersMatch('저는 입니다', '저는 [Name]입니다')).toBe(false);
  });

  test('NFD input still matches an alternative', () => {
    expect(answersMatch('진짜'.normalize('NFD'), '정말 / 진짜')).toBe(true);
  });
});

describe('acceptedAnswers', () => {
  test('a plain term accepts only itself', () => {
    expect(acceptedAnswers('사과')).toEqual(['사과']);
  });

  test('lists the whole term and each alternative', () => {
    expect(acceptedAnswers('아래 / 밑')).toEqual(['아래 / 밑', '아래', '밑']);
  });
});

describe('typedMatches', () => {
  const answers = ['저는 물을 마셔요.', '물을 마셔요.'];

  test('accepts any of the right answers', () => {
    expect(typedMatches('저는 물을 마셔요.', answers)).toBe(true);
    expect(typedMatches('물을 마셔요.', answers)).toBe(true);
  });

  test('ignores case, punctuation, spaces and the Unicode form', () => {
    expect(typedMatches(' 저는물을 마셔요 '.normalize('NFD'), answers)).toBe(true);
    expect(typedMatches('i DRINK water', ['I drink water.'])).toBe(true);
  });

  test('rejects a different sentence and an empty answer', () => {
    expect(typedMatches('저는 차를 마셔요.', answers)).toBe(false);
    expect(typedMatches('  ', answers)).toBe(false);
  });

  test('does not accept a near miss: the learner can overrule it', () => {
    expect(typedMatches('저는 물을 마서요.', answers)).toBe(false);
  });
});

describe('answerCloseness', () => {
  test('an exact answer is exact', () => {
    expect(answerCloseness('사과', '사과')).toBe('exact');
    expect(answerCloseness('정말', '정말 / 진짜')).toBe('exact');
  });

  test('blanks, spaces and slashes do not matter', () => {
    expect(answerCloseness('이에요/ 예요', '___이에요 / ___예요')).toBe('close');
    expect(answerCloseness('이에요', '___이에요 / ___예요')).toBe('close');
    expect(answerCloseness('~예요', '___이에요 / ___예요')).toBe('close');
    expect(answerCloseness('만나서반가워요!', '만나서 반가워요')).toBe('close');
  });

  test('forgives a small typo in a longer answer', () => {
    expect(answerCloseness('반가워오', '반가워요')).toBe('close'); // one jamo off
    expect(answerCloseness('restaurnt', 'restaurant')).toBe('close');
  });

  test('a short answer must be right', () => {
    expect(answerCloseness('불', '물')).toBe('wrong');
    expect(answerCloseness('cat', 'car')).toBe('wrong');
  });

  test('a different word is wrong', () => {
    expect(answerCloseness('고맙습니다', '안녕하세요')).toBe('wrong');
    expect(answerCloseness('', '사과')).toBe('wrong');
    expect(answerCloseness('___', '사과')).toBe('wrong');
  });
});

describe('editDistance and allowedTypos', () => {
  test('count single-letter changes', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('', 'abc')).toBe(3);
  });

  test('allow more typos in longer answers', () => {
    expect([3, 4, 6, 12, 30].map(allowedTypos)).toEqual([0, 1, 1, 2, 3]);
  });
});

describe('speech levels', () => {
  it('counts the formal form of a polite flashcard as close (right)', () => {
    expect(answerCloseness('만나서 반갑습니다', '만나서 반가워요')).toBe('close');
  });

  it('counts the polite form of a formal flashcard as close (right)', () => {
    expect(answerCloseness('감사해요', '감사합니다')).toBe('close');
  });

  it('accepts either level in typed sentences, without spaces', () => {
    expect(typedMatches('저는 학생입니다', ['저는 학생이에요'])).toBe(true);
    expect(typedMatches('밥을먹어요', ['밥을 먹습니다.'])).toBe(true);
  });

  it('still rejects another word in the other level', () => {
    expect(answerCloseness('만나서 고맙습니다', '만나서 반가워요')).toBe('wrong');
    expect(typedMatches('저는 의사입니다', ['저는 학생이에요'])).toBe(false);
  });
});

describe('particles on a flashcard word', () => {
  it('counts the stored noun with a fitting particle as close (right)', () => {
    expect(answerCloseness('이름이', '이름')).toBe('close');
    expect(answerCloseness('이름은', '이름')).toBe('close');
    expect(answerCloseness('의사가', '의사')).toBe('close');
    expect(answerCloseness('학교에서', '학교')).toBe('close');
  });

  it('needs the form of the particle that fits the last letter', () => {
    expect(withParticle('이름가', '이름')).toBe(false);
    expect(withParticle('의사이', '의사')).toBe(false);
  });

  it('only adds to the stored word, never takes from the typed one', () => {
    expect(withParticle('아이', '아')).toBe(false); // 아 ends in a vowel: 이 does not fit
    expect(answerCloseness('이름표', '이름')).toBe('wrong');
  });

  it('does not apply to one-syllable words, where it would accept other words', () => {
    expect(withParticle('사랑', '사')).toBe(false);
    expect(withParticle('기도', '기')).toBe(false);
  });
});
