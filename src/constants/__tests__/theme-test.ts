import { Colors, PASTELS, resolveScheme, themeColors } from '@/constants/theme';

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
