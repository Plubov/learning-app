import { parseKey } from '@/lib/achievement-keys';

describe('parseKey', () => {
  it('splits the kind and the target', () => {
    expect(parseKey('words_100')).toEqual({ kind: 'words', target: 100 });
    expect(parseKey('focus_10')).toEqual({ kind: 'focus', target: 10 });
  });
});
