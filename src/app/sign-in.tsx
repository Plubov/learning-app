import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBackground } from '@/components/app-background';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { enabledProviders, sessionFromUrl, signInWith, type OAuthProvider } from '@/lib/oauth';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Message = { kind: 'error' | 'info'; text: string };

const PROVIDER_NAMES: Record<OAuthProvider, string> = { google: 'Google', facebook: 'Facebook' };

/** A failed sign-in with Google or Facebook comes back to this page with the reason in the address (web). */
function returnedError(): Message | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const found = sessionFromUrl(window.location.href);
  return found && 'error' in found ? { kind: 'error', text: found.error } : null;
}

export default function SignInScreen() {
  const theme = useTheme();
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(returnedError);
  // Google and Facebook appear once they are switched on in Supabase Auth.
  const [providers, setProviders] = useState<OAuthProvider[]>([]);

  useEffect(() => {
    let active = true;
    enabledProviders().then(
      (found) => active && setProviders(found),
      () => undefined, // Without them, email and password still work.
    );
    return () => {
      active = false;
    };
  }, []);

  async function signInWithProvider(provider: OAuthProvider) {
    setBusy(true);
    setMessage(null);
    try {
      await signInWith(provider);
    } catch (reason) {
      setMessage({ kind: 'error', text: reason instanceof Error ? reason.message : String(reason) });
    }
    setBusy(false);
  }

  async function signIn() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    // On success the session changes and the root layout switches screens.
    if (error) {
      setMessage({
        kind: 'error',
        text: error.code === 'invalid_credentials' ? t('signIn.invalid') : error.message,
      });
    }
  }

  const canSubmit = email.trim() !== '' && password !== '' && !busy;

  return (
    <ThemedView style={styles.container}>
      <AppBackground />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.form}>
          <ThemedText type="subtitle">Learning App</ThemedText>

          <TextField
            placeholder={t('signIn.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
          />
          <TextField
            placeholder={t('signIn.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            onSubmitEditing={canSubmit ? signIn : undefined}
          />

          {message && (
            <ThemedText
              type="small"
              style={{ color: message.kind === 'error' ? theme.danger : theme.textSecondary }}>
              {message.text}
            </ThemedText>
          )}

          <Button title={t('signIn.submit')} onPress={signIn} disabled={!canSubmit} busy={busy} />
          {providers.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.or}>
              {t('signIn.or')}
            </ThemedText>
          )}
          {providers.map((provider) => (
            <Button
              key={provider}
              title={t('signIn.with', { name: PROVIDER_NAMES[provider] })}
              variant="secondary"
              onPress={() => signInWithProvider(provider)}
              disabled={busy}
            />
          ))}
          <Button
            title={t('signIn.noAccount')}
            variant="secondary"
            onPress={() => router.push('/sign-up')}
            disabled={busy}
          />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, padding: Spacing.four, alignItems: 'center', justifyContent: 'center' },
  form: { width: '100%', maxWidth: MaxContentWidth / 2, gap: Spacing.three },
  or: { textAlign: 'center' },
});
