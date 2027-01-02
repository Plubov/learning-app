import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme, useTokens } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
};

export function ThemedView({ style, lightColor, darkColor, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();
  const { cardShadow } = useTokens();

  // Cards are set off by a thin line (drawn as a shadow, so it takes no room).
  const shadow = type === 'backgroundElement' ? cardShadow : undefined;
  return <View style={[{ backgroundColor: theme[type ?? 'background'] }, shadow, style]} {...otherProps} />;
}
