import {
  answerHero,
  Colors,
  COURSE_COLOR_NAMES,
  courseColorOf,
  courseHero,
  DEFAULT_DESIGN,
  DESIGN_NAMES,
  DESIGNS,
  designTokens,
  flashcardHero,
  heroIsBright,
  ICON_TONES,
  overridesSnippet,
  Radius,
  RATING_TONES,
  resolveScheme,
  themeColors,
  type HeroColors,
  type ThemeColor,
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
  it('starts with Original: green buttons on a vanilla page, its block deep green in both modes', () => {
    expect(DEFAULT_DESIGN).toBe('original');
    const light = themeColors('light');
    expect(light).toEqual(themeColors('light', 'original'));
    expect(light.tint).toBe('#1B7A52');
    expect(themeColors('dark').hero).toBe(light.hero);
    expect(heroIsBright('light', 'original')).toBe(false);
  });

  it('keeps the black controls and the white page in the single-colour designs', () => {
    for (const name of DESIGN_NAMES.filter((n) => n !== 'original')) {
      const colors = themeColors('light', name);
      expect(colors.hero).toBe(DESIGNS[name].hero);
      expect(colors.tint).toBe(Colors.light.tint);
      expect(colors.bar).toBe(Colors.light.bar);
      expect(colors.background).toBe(Colors.light.background);
    }
  });

  it('keeps the bold designs bright in dark mode and darkens the others', () => {
    expect(themeColors('dark', 'lime').hero).toBe(DESIGNS.lime.hero);
    expect(heroIsBright('dark', 'lime')).toBe(true);
    expect(themeColors('dark', 'sage').hero).toBe(DESIGNS.sage.darkHero);
    expect(heroIsBright('dark', 'sage')).toBe(false);
    expect(heroIsBright('light', 'sage')).toBe(true);
  });
});

describe('design overrides', () => {
  it('uses valid colours from the panel and ignores half-typed ones', () => {
    const colors = themeColors('light', 'sage', { colors: { tint: '#112233', hero: '#12' } });
    expect(colors.tint).toBe('#112233');
    expect(colors.hero).toBe(DESIGNS.sage.hero);
  });

  it('applies radius overrides and draws the line in the given colour', () => {
    const tokens = designTokens({ radius: { card: 4 } }, '#123456');
    expect(tokens.radius.card).toBe(4);
    expect(tokens.radius.button).toBe(Radius.button);
    expect(tokens.cardShadow.boxShadow).toContain('#123456');
  });

  it('lists only changed values for sending back', () => {
    expect(overridesSnippet({}, 'light')).toBe('');
    expect(overridesSnippet({ radius: { card: Radius.card } }, 'light')).toBe('');
    const text = overridesSnippet({ radius: { card: 4 }, colors: { tint: '#112233' } }, 'light', 'sky');
    expect(text).toContain('Radius.card: 4');
    expect(text).toContain('light.tint (sky): #112233');
  });
});

/** WCAG contrast ratio of two "#RRGGBB" colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Text colours and what they stand on. */
const PAIRS: [ThemeColor, ThemeColor][] = [
  ['text', 'background'],
  ['text', 'backgroundElement'],
  ['text', 'tintSoft'],
  ['textSecondary', 'background'],
  ['textSecondary', 'backgroundElement'],
  ['textSecondary', 'tintSoft'],
  ['onTint', 'tint'],
  ['onHero', 'hero'],
  ['heroMuted', 'hero'],
  ['onHeroButton', 'heroButton'],
  ['success', 'successSoft'],
  ['success', 'background'],
  ['danger', 'dangerSoft'],
  ['danger', 'background'],
  ['onBar', 'bar'],
  ['onBarActive', 'barActive'],
  ['onFlashcards', 'flashcards'],
  ['onFlashcardsSoft', 'flashcardsSoft'],
  ['flashcards', 'backgroundElement'],
  ['info', 'backgroundElement'],
  ['tint', 'backgroundElement'],
  ['success', 'backgroundElement'],
  ['onAccent', 'accent'],
  ['warm', 'backgroundElement'],
];

/** Everyday text, also the secondary one, is held to the strict level. */
const STRONG: [ThemeColor, ThemeColor][] = [
  ['text', 'background'],
  ['textSecondary', 'background'],
  ['textSecondary', 'backgroundElement'],
  ['onAccent', 'accent'],
];

describe.each(DESIGN_NAMES)('%s', (name) => {
  it.each(['light', 'dark'] as const)('keeps every text readable in %s mode', (scheme) => {
    const colors = themeColors(scheme, name);
    const weak = PAIRS.filter(([ink, ground]) => contrast(colors[ink], colors[ground]) < 4.5);
    expect(weak).toEqual([]);
    expect(STRONG.filter(([ink, ground]) => contrast(colors[ink], colors[ground]) < 7)).toEqual([]);
  });
});

describe('colours with a meaning', () => {
  const readable = (c: HeroColors) =>
    Math.min(contrast(c.onHero, c.hero), contrast(c.heroMuted, c.hero), contrast(c.onHeroButton, c.heroButton));

  it('keeps text on every course colour and on flashcards readable', () => {
    const ids = Array.from({ length: 60 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    expect(new Set(ids.map(courseColorOf)).size).toBe(COURSE_COLOR_NAMES.length);
    for (const id of ids) expect(readable(courseHero(id))).toBeGreaterThanOrEqual(4.5);
    for (const scheme of ['light', 'dark'] as const) expect(readable(flashcardHero(scheme))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(DESIGN_NAMES)('keeps checked flashcards and the rating buttons readable (%s)', (name) => {
    for (const scheme of ['light', 'dark'] as const) {
      const colors = themeColors(scheme, name);
      for (const correct of [true, false]) expect(readable(answerHero(colors, correct))).toBeGreaterThanOrEqual(4.5);
      for (const tone of Object.values(RATING_TONES)) {
        expect(contrast(tone[scheme][0], tone[scheme][1])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps icons clear on their tiles', () => {
    for (const tone of Object.values(ICON_TONES)) {
      for (const [fill, ink] of [tone.light, tone.dark]) expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
