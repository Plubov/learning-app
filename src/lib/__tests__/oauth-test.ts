import { sessionFromUrl } from '@/lib/oauth';

jest.mock('@/lib/supabase', () => ({ supabase: {}, supabaseConfig: { url: '', key: '' } }));

describe('sessionFromUrl', () => {
  it('reads the tokens after #', () => {
    expect(sessionFromUrl('learningapp://#access_token=a&refresh_token=r&expires_in=3600')).toEqual({
      access_token: 'a',
      refresh_token: 'r',
    });
  });

  it('reads an error', () => {
    expect(
      sessionFromUrl('learningapp://?error=access_denied&error_description=Signups+not+allowed'),
    ).toEqual({
      error: 'Signups not allowed',
    });
  });

  it('gives null without tokens', () => {
    expect(sessionFromUrl('learningapp://')).toBeNull();
  });
});
