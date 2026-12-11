import {
  Colors,
  designTokens,
  overridesSnippet,
  PASTELS,
  DARK_TONES,
  DEFAULT_PASTEL,
  Radius,
  resolveScheme,
  themeColors,
} from '@/constants/theme';

describe('resolveScheme', () => {
  it('follows the device in system mode', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
  });

  it('uses the chosen mode otherwise', () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
});

describe('themeColors', () => {
  it('puts the pastel behind the page in light mode and keeps the green', () => {
    const colors = themeColors('light', 'peach');
    expect(colors.background).toBe(PASTELS.peach.background);
    expect(colors.backgroundAccent).toBe(PASTELS.peach.accent);
    expect(colors.tint).toBe(Colors.light.tint);
  });

  it('ignores the pastel in dark mode', () => {
    expect(themeColors('dark', 'peach')).toEqual(Colors.dark);
  });
});

describe('design overrides', () => {
  it('uses valid colours from the panel and ignores half-typed ones', () => {
    const colors = themeColors('light', 'sage', { colors: { tint: '#112233', hero: '#12' } });
    expect(colors.tint).toBe('#112233');
    expect(colors.hero).toBe(Colors.light.hero);
  });

  it('applies radius and shadow overrides', () => {
    const tokens = designTokens({ radius: { card: 4 }, shadow: 12 });
    expect(tokens.radius.card).toBe(4);
    expect(tokens.radius.button).toBe(Radius.button);
    expect(tokens.cardShadow.boxShadow).toContain('0.12');
  });

  it('lists only changed values for sending back', () => {
    expect(overridesSnippet({}, 'light')).toBe('');
    expect(overridesSnippet({ radius: { card: Radius.card } }, 'light')).toBe('');
    const text = overridesSnippet({ radius: { card: 4 }, shadow: 12, colors: { tint: '#112233' } }, 'light');
    expect(text).toContain('Radius.card: 4');
    expect(text).toContain('Card shadow: 12 %');
    expect(text).toContain('Colors.light.tint: #112233');
  });
});

describe('dark tones', () => {
  it('colour the page, cards, rows and borders in dark mode, and keep text and buttons', () => {
    const colors = themeColors('dark', DEFAULT_PASTEL, {}, 'midnight');
    expect(colors.background).toBe(DARK_TONES.midnight.background);
    expect(colors.backgroundElement).toBe(DARK_TONES.midnight.element);
    expect(colors.border).toBe(DARK_TONES.midnight.border);
    expect(colors.tint).toBe(Colors.dark.tint);
    expect(colors.text).toBe(Colors.dark.text);
  });

  it('are ignored in light mode', () => {
    expect(themeColors('light', 'sage', {}, 'plum').background).toBe(PASTELS.sage.background);
  });

  it('start with the dark colours the app always had', () => {
    expect(themeColors('dark', 'sage')).toEqual(Colors.dark);
  });

  it('light mode starts with Vanilla', () => {
    expect(DEFAULT_PASTEL).toBe('butter');
  });
});
