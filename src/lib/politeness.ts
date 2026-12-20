/**
 * Korean speech levels in typed answers: a sentence ending in the formal
 * -습니다 / -ㅂ니다 (also the question form -습니까 / -ㅂ니까) says the same
 * as the polite -아요 / -어요 form, e.g. 반갑습니다 = 반가워요,
 * 감사합니다 = 감사해요, 학생입니다 = 학생이에요. typedMatches and
 * answerCloseness (text.ts) accept either, whichever the card or exercise
 * stores. Pure, rule-based (no AI, no dictionary): the formal form is turned
 * back into its stem, and the stem into every polite form it could take,
 * including the common irregular verbs. A wrong guess can only make an
 * answer count as right that differs in the ending's form, never in its
 * meaning, so the rules may be generous.
 */

const BASE = 0xac00;
const LAST = 0xd7a3;

/** Vowel (medial) indexes in a Hangul syllable. */
const V = { a: 0, ae: 1, eo: 4, e: 5, yeo: 6, o: 8, wa: 9, oe: 11, u: 13, wo: 14, wi: 16, eu: 18, ui: 19, i: 20 } as const;
/** Final consonant indexes. */
const T = { none: 0, d: 7, l: 8, b: 17, s: 19, ss: 20, h: 27 } as const;
/** The initial ㄹ and ㅇ (a syllable that starts with a vowel). */
const L_RIEUL = 5;
const L_IEUNG = 11;

type Syllable = { l: number; v: number; t: number };

function split(char: string): Syllable | null {
  const code = char.charCodeAt(0);
  if (code < BASE || code > LAST) return null;
  const index = code - BASE;
  return { l: Math.floor(index / 588), v: Math.floor((index % 588) / 28), t: index % 28 };
}

function join({ l, v, t }: Syllable): string {
  return String.fromCharCode(BASE + l * 588 + v * 28 + t);
}

/** The stems a formal word can come from ("반갑습니다" → 반갑; "압니다" → 아, 알). */
function formalStems(word: string): string[] {
  const match = /^(.*?)(습|ㅂ)?니[다까]$/u.exec(word);
  if (!match) return [];
  if (word.endsWith('습니다') || word.endsWith('습니까')) {
    const stem = word.slice(0, -3);
    return stem === '' ? [] : [stem];
  }
  // -ㅂ니다: the ㅂ is the final consonant of the syllable before 니다.
  const before = word.slice(0, -2);
  const last = split(before.slice(-1));
  if (!last || last.t !== T.b) return [];
  const prefix = before.slice(0, -1);
  const open = prefix + join({ ...last, t: T.none });
  // ㄹ stems drop their ㄹ here (알다 → 압니다), so it may have to come back.
  return [open, prefix + join({ ...last, t: T.l })];
}

/** -아요 or -어요 after a syllable: ㅏ and ㅗ take 아, everything else 어. */
function brightVowel(v: number): boolean {
  return v === V.a || v === V.o;
}

/** Every polite (-요) form a stem could take. */
function politeForms(stem: string): string[] {
  const head = stem.slice(0, -1);
  const last = split(stem.slice(-1));
  if (!last) return [];
  const forms = new Set<string>();
  const add = (word: string) => forms.add(`${word}요`);
  const ending = (bright: boolean) => (bright ? '아' : '어');

  // The copula and its negation: 학생이 → 학생이에요, 의사이 → 의사예요, 아니 → 아니에요.
  if (stem.endsWith('아니')) add(`${stem}에`);
  if (last.l === L_IEUNG && last.v === V.i && last.t === T.none) {
    add(`${stem}에`);
    if (head !== '') add(`${head}예`);
  }

  if (last.t === T.none) {
    if (stem.endsWith('하')) add(`${head}해`);
    switch (last.v) {
      case V.a:
      case V.eo:
      case V.ae:
      case V.e:
        add(stem); // 가 → 가요, 서 → 서요, 보내 → 보내요
        break;
      case V.o:
        add(head + join({ ...last, v: V.wa })); // 보 → 봐요, 오 → 와요
        break;
      case V.u:
        add(head + join({ ...last, v: V.wo })); // 주 → 줘요
        break;
      case V.i:
        add(head + join({ ...last, v: V.yeo })); // 마시 → 마셔요
        if (stem.endsWith('시')) add(`${head}세`); // 하시 → 하세요
        break;
      case V.oe:
        add(head + join({ ...last, v: 10 })); // 되 → 돼요 (ㅙ)
        add(`${stem}어`);
        break;
      case V.eu: {
        // ㅡ drops: 쓰 → 써요, 아프 → 아파요; 르 doubles its ㄹ: 모르 → 몰라요.
        const previous = split(head.slice(-1));
        const bright = previous ? brightVowel(previous.v) : false;
        add(head + join({ ...last, v: bright ? V.a : V.eo }));
        if (last.l === L_RIEUL && previous && previous.t === T.none) {
          add(head.slice(0, -1) + join({ ...previous, t: T.l }) + join({ l: L_RIEUL, v: bright ? V.a : V.eo, t: T.none }));
        }
        break;
      }
      default:
        add(`${stem}어`); // 쉬 → 쉬어요
    }
    return [...forms];
  }

  // A stem ending in a consonant: regular first.
  const bright = last.t !== T.ss && brightVowel(last.v); // past 았/었 and 있 take 어
  add(`${stem}${ending(bright)}`);
  const open = head + join({ ...last, t: T.none });
  if (last.t === T.b) {
    // ㅂ irregular: 반갑 → 반가워요, 돕 → 도와요.
    add(`${open}${last.v === V.o ? '와' : '워'}`);
  }
  if (last.t === T.d) add(head + join({ ...last, t: T.l }) + ending(bright)); // 듣 → 들어요
  if (last.t === T.s) add(`${open}${ending(bright)}`); // 짓 → 지어요
  if (last.t === T.h && (last.v === V.a || last.v === V.eo)) {
    add(head + join({ ...last, v: V.ae, t: T.none })); // 그렇 → 그래요
  }
  return [...forms];
}

/**
 * The sentence with its last word, when that is formal, in every polite
 * form it could take (with the punctuation after it kept). Empty when the
 * sentence does not end in a formal form.
 */
export function politeVariants(sentence: string): string[] {
  const match = /^(.*?)(\p{Script=Hangul}+)([\p{P}\s]*)$/u.exec(sentence.normalize('NFC').trim());
  if (!match) return [];
  const [, before, word, after] = match;
  const question = word.endsWith('까');
  return formalStems(word)
    .flatMap(politeForms)
    .map((polite) => `${before}${polite}${question && after === '' ? '?' : after}`);
}
