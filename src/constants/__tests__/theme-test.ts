import {
  Colors,
  DEFAULT_DESIGN,
  DESIGN_NAMES,
  DESIGNS,
  designTokens,
  heroIsBright,
  overridesSnippet,
  Radius,
  resolveScheme,
  themeColors,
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
  it('starts with Lime', () => {
    expect(DEFAULT_DESIGN).toBe('lime');
    expect(themeColors('light')).toEqual(themeColors('light', 'lime'));
  });

  it('changes only the block of colour and the soft fill, never the black controls', () => {
    for (const name of DESIGN_NAMES) {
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
  ['onAccent', 'accent'],
  ['warm', 'backgroundElement'],
];

/** Everyday text, also the secondary one, is held to the strict level. */
const STRONG: [ThemeColor, ThemeColor][] = [
  ['text', 'background'],
  ['textSecondary', 'background'],
  ['textSecondary', 'backgroundElement'],
  ['onAccent', 'accent'],
  ['onTint', 'tint'],
];

describe.each(DESIGN_NAMES)('%s', (name) => {
  it.each(['light', 'dark'] as const)('keeps every text readable in %s mode', (scheme) => {
    const colors = themeColors(scheme, name);
    const weak = PAIRS.filter(([ink, ground]) => contrast(colors[ink], colors[ground]) < 4.5);
    expect(weak).toEqual([]);
    expect(STRONG.filter(([ink, ground]) => contrast(colors[ink], colors[ground]) < 7)).toEqual([]);
  });
});
