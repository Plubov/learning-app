import type { ReactNode } from 'react';

import type { HeroColors } from '@/constants/theme';
import { HeroToneContext } from '@/hooks/use-theme';

/**
 * Gives the blocks of colour inside it other colours than the design's: a
 * course its own pastel, flashcards their violet. Everything that reads
 * useTheme() inside (the block, its text, button and bar) follows.
 */
export function HeroTone({ colors, children }: { colors: HeroColors; children: ReactNode }) {
  return <HeroToneContext.Provider value={colors}>{children}</HeroToneContext.Provider>;
}
