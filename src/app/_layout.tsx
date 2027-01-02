// Web only: font variables used by Fonts (constants/theme.ts).
import '@/global.css';

// Each weight from its own file, so only these three go into the app.
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { useFonts } from '@expo-google-fonts/geist/useFonts';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FontFamily, themeColors, type ColorScheme, type DesignName } from '@/constants/theme';
import { AppearanceProvider, useAppearance } from '@/lib/appearance';

import { LanguageProvider } from '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';

// Keep the splash screen up until we know whether someone is logged in,
// so the sign-in screen does not flash for a logged-in user.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // Lets gestures (dragging word tiles) work everywhere in the app.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppearanceProvider>
        <ThemedRoot />
      </AppearanceProvider>
    </GestureHandlerRootView>
  );
}

function ThemedRoot() {
  const { scheme, design } = useAppearance();
  return (
    <ThemeProvider value={navigationTheme(scheme, design)}>
      <LanguageProvider>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

/**
 * Colours and font for the parts drawn by the navigation library (screen headers,
 * the page behind each screen, the tab bar), taken from the app's theme.
 */
function navigationTheme(scheme: ColorScheme, design: DesignName) {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = themeColors(scheme, design);
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.tint,
      background: c.background,
      card: c.background,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
    fonts: {
      ...base.fonts,
      regular: { fontFamily: FontFamily.regular, fontWeight: '400' as const },
      medium: { fontFamily: FontFamily.medium, fontWeight: '500' as const },
      bold: { fontFamily: FontFamily.medium, fontWeight: '500' as const },
    },
  };
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  // The stored light/dark choice, so the app does not flash in the wrong one.
  const { loaded: appearanceLoaded } = useAppearance();
  // The app's font (see FontFamily in constants/theme.ts). If it fails to
  // load, the app goes on with the system font instead of hanging.
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
  });
  const ready = !isLoading && appearanceLoaded && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
    }
  }, [ready]);

  if (!ready) return null;

  // Stack.Protected: a screen is reachable only while its guard is true.
  // When the session changes, Expo Router moves to the screen that is allowed.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
      {/* Design preview without sign-in; redirects away outside development. */}
      <Stack.Screen name="dev-preview" />
    </Stack>
  );
}
