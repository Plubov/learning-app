import { politeVariants } from '@/lib/politeness';

const has = (formal: string, polite: string) => expect(politeVariants(formal)).toContain(polite);

describe('politeVariants', () => {
  it.each([
    ['만나서 반갑습니다', '만나서 반가워요'],
    ['고맙습니다', '고마워요'],
    ['감사합니다', '감사해요'],
    ['저는 학생입니다', '저는 학생이에요'],
    ['저는 의사입니다', '저는 의사예요'],
    ['아닙니다', '아니에요'],
    ['갑니다', '가요'],
    ['봅니다', '봐요'],
    ['커피를 마십니다', '커피를 마셔요'],
    ['밥을 먹습니다', '밥을 먹어요'],
    ['좋습니다', '좋아요'],
    ['있습니다', '있어요'],
    ['갔습니다', '갔어요'],
    ['했습니다', '했어요'],
    ['됩니다', '돼요'],
    ['줍니다', '줘요'],
    ['씁니다', '써요'],
    ['아픕니다', '아파요'],
    ['모릅니다', '몰라요'],
    ['압니다', '알아요'],
    ['만듭니다', '만들어요'],
    ['음악을 듣습니다', '음악을 들어요'],
    ['돕습니다', '도와요'],
    ['그렇습니다', '그래요'],
    ['하십니다', '하세요'],
  ])('%s → %s', (formal, polite) => has(formal, polite));

  it('turns a formal question into a polite one', () => {
    has('어디에 갑니까?', '어디에 가요?');
    has('뭐 합니까', '뭐 해요?');
  });

  it('keeps punctuation after the last word', () => has('반갑습니다!', '반가워요!'));

  it('leaves a sentence that is not formal alone', () => {
    expect(politeVariants('반가워요')).toEqual([]);
    expect(politeVariants('hello')).toEqual([]);
  });
});
