import { View, type ViewProps } from 'react-native';

import { CardShadow, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
};

export function ThemedView({ style, lightColor, darkColor, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  // White cards float on a soft shadow instead of having a border.
  const shadow = type === 'backgroundElement' ? CardShadow : undefined;
  return <View style={[{ backgroundColor: theme[type ?? 'background'] }, shadow, style]} {...otherProps} />;
}
