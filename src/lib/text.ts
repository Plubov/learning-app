import { politeVariants } from '@/lib/politeness';

/**
 * Text as it is stored: Unicode NFC and trimmed. Korean Hangul can be encoded
 * as whole syllables (NFC) or as separate letters (NFD); both look the same
 * but compare unequal, so everything is normalised before saving or comparing.
 */
export function cleanText(value: string): string {
  return value.normalize('NFC').trim();
}

/** Form used for comparing answers: cleaned, one space, lower case, " / ". */
function canonical(s: string): string {
  return cleanText(s)
    .replace(/\s+/g, ' ')
    .replace(/ ?\/ ?/g, ' / ')
    .toLowerCase();
}

/**
 * The answers accepted for a stored term, besides the term itself:
 * - each side of a slash: "정말 / 진짜" accepts 정말 and 진짜
 * - without a bracketed addition: "덥다 (더워요)" accepts 덥다,
 *   "(만나서) 반가워요" accepts 반가워요 and also 만나서 반가워요
 */
export function acceptedAnswers(expected: string): string[] {
  const whole = canonical(expected);
  const variants = new Set([whole]);
  for (const alternative of whole.split(' / ')) {
    variants.add(alternative.trim());
    if (alternative.includes('(')) {
      variants.add(
        alternative
          .replace(/\([^)]*\)/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      );
      variants.add(alternative.replace(/[()]/g, '').replace(/\s+/g, ' ').trim());
    }
  }
  variants.delete('');
  return [...variants];
}

/** "[Name]" in an accepted answer stands for any text the learner fills in. */
function matchesWithPlaceholders(typed: string, answer: string): boolean {
  if (!answer.includes('[')) return typed === answer;
  const pattern = answer
    .split(/\[[^\]]*\]/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.+');
  return typed === answer || new RegExp(`^${pattern}$`).test(typed);
}

/**
 * Whether a typed answer matches the expected one. Both sides are cleaned,
 * runs of whitespace count as one space, and Latin letters ignore case.
 * Alternatives and optional parts are accepted (see acceptedAnswers).
 */
export function answersMatch(typed: string, expected: string): boolean {
  const answer = canonical(typed);
  if (answer === '') return false;
  return acceptedAnswers(expected).some((accepted) => matchesWithPlaceholders(answer, accepted));
}

/** A typed sentence as compared: no case, punctuation or spaces (Korean spacing varies). */
function sentenceKey(text: string): string {
  return cleanText(text)
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, '');
}

/**
 * Whether a typed answer says the same as an accepted one in the other
 * speech level: formal -습니다 / -ㅂ니다 against polite -아요 / -어요, either
 * way round (반갑습니다 = 반가워요; see politeness.ts). Spaces and
 * punctuation are set aside as in typedMatches.
 */
function sameInOtherLevel(typed: string, accepted: readonly string[]): boolean {
  const key = sentenceKey(typed);
  if (key === '') return false;
  const keys = new Set(accepted.map(sentenceKey));
  return (
    politeVariants(typed).some((variant) => keys.has(sentenceKey(variant))) ||
    accepted.some((answer) => politeVariants(answer).some((variant) => sentenceKey(variant) === key))
  );
}

/**
 * Whether a typed answer is one of the right ones. Each is compared like
 * answersMatch (alternatives with " / ", optional brackets) and also with
 * case, punctuation and spaces set aside, so "저는 학생이에요" matches
 * "저는학생이에요." The formal and the polite speech level both count
 * (반갑습니다 for 반가워요). Words and endings must still be right
 * otherwise: a wrong particle is wrong.
 */
export function typedMatches(typed: string, answers: readonly string[]): boolean {
  const key = sentenceKey(typed);
  if (key === '') return false;
  return answers.some(
    (answer) =>
      answersMatch(typed, answer) ||
      acceptedAnswers(answer).some((accepted) => sentenceKey(accepted) === key) ||
      sameInOtherLevel(typed, acceptedAnswers(answer)),
  );
}

/**
 * An answer as compared leniently: no case, spaces, punctuation, symbols or
 * blanks ("___", "~"), and Korean split into its letters (jamo, NFD), so a
 * typo in one letter of a syllable is one difference, not a whole syllable.
 */
function looseKey(text: string): string {
  return cleanText(text)
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[\p{P}\p{S}\s]/gu, '')
    .normalize('NFD');
}

/** How many single letters must be added, removed or changed to turn `a` into `b`. */
export function editDistance(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let previous = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return previous[y.length];
}

/**
 * Typos forgiven in an answer of `length` letters (Korean counted in jamo):
 * none up to 3, then one for every 6 letters, at most 3. "물" must be exact;
 * in "이에요" (6 jamo) one letter may be off.
 */
export function allowedTypos(length: number): number {
  if (length <= 3) return 0;
  return Math.min(3, Math.max(1, Math.floor(length / 6)));
}

export type Closeness = 'exact' | 'close' | 'wrong';

/**
 * How close a typed flashcard answer is, for the flashcard review, where
 * small slips should not count against the learner:
 *   exact  matches as answersMatch does (alternatives, optional brackets)
 *   close  matches once spaces, punctuation and blanks are set aside, with
 *          a few typos forgiven (allowedTypos); any one alternative or all
 *          of them together count; or says the same in the other speech
 *          level (반갑습니다 for 반가워요, see sameInOtherLevel)
 *   wrong  otherwise
 */
/**
 * The particles a Korean noun can carry, by whether the noun ends in a
 * consonant (받침): 이름이, 이름은, 이름을 but 의사가, 의사는, 의사를.
 */
const PARTICLES_AFTER_CONSONANT = ['이', '은', '을', '과', '으로', '이랑', '이에요', '이야'];
const PARTICLES_AFTER_VOWEL = ['가', '는', '를', '와', '로', '랑', '예요', '야'];
const PARTICLES_ANY = ['도', '의', '에', '에서', '에게', '한테', '만', '하고', '까지', '부터', '처럼', '보다'];

/** Whether the last letter of a Korean word ends in a consonant (has a 받침). */
function endsInConsonant(word: string): boolean | null {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return null;
  return (code - 0xac00) % 28 !== 0;
}

/**
 * Whether the typed answer is the stored Korean word with a particle
 * attached (이름이 for 이름, 의사는 for 의사), with the form of the particle
 * that the word's last letter needs. Only adding to the stored word counts,
 * never taking something off the typed one (아이 is not 아 + 이). Only for
 * words of two syllables or more.
 */
export function withParticle(typed: string, expected: string): boolean {
  const word = sentenceKey(expected);
  const given = sentenceKey(typed);
  // A one-syllable word plus a "particle" is too often another word (사랑 is not 사 + 랑, 기도 not 기 + 도).
  if ([...word].length < 2 || !given.startsWith(word) || given === word) return false;
  const consonant = endsInConsonant(word);
  if (consonant === null) return false;
  const rest = given.slice(word.length);
  return [...(consonant ? PARTICLES_AFTER_CONSONANT : PARTICLES_AFTER_VOWEL), ...PARTICLES_ANY].includes(rest);
}

export function answerCloseness(typed: string, expected: string): Closeness {
  if (answersMatch(typed, expected)) return 'exact';
  const key = looseKey(typed);
  if (key === '') return 'wrong';
  if (sameInOtherLevel(typed, acceptedAnswers(expected))) return 'close';
  if (acceptedAnswers(expected).some((answer) => withParticle(typed, answer))) return 'close';
  const candidates = new Set([looseKey(expected), ...acceptedAnswers(expected).map(looseKey)]);
  candidates.delete('');
  for (const candidate of candidates) {
    if (editDistance(key, candidate) <= allowedTypos([...candidate].length)) return 'close';
  }
  return 'wrong';
}

/** Like cleanText, but an empty result becomes null (for optional fields). */
export function cleanOptionalText(value: string): string | null {
  const cleaned = cleanText(value);
  return cleaned === '' ? null : cleaned;
}

/**
 * Korean leaves out "I" when it is clear: 저는 지금 가요 and 지금 가요 say
 * the same. These subject and topic forms of "I" may therefore be added or
 * left out in a sentence answer. Other words (네, 같이, …) change the
 * meaning and are not optional here.
 */
const OPTIONAL_SUBJECTS = new Set(['저는', '제가', '나는', '내가']);

/** The sentence without its subject "I" (저는, 제가, 나는, 내가), or unchanged when it has none. */
export function withoutSubject(sentence: string): string {
  const words = sentence.normalize('NFC').trim().split(/\s+/);
  const kept = words.filter((word) => !OPTIONAL_SUBJECTS.has(word.replace(/[\p{P}]+$/u, '')));
  return kept.length > 0 && kept.length < words.length ? kept.join(' ') : sentence;
}

/** The sentence, and the sentence without its subject "I" when it has one. */
export function subjectVariants(sentence: string): string[] {
  const without = withoutSubject(sentence);
  return without === sentence ? [sentence] : [sentence, without];
}
