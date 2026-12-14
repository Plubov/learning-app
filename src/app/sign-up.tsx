import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBackground } from '@/components/app-background';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { MIN_PASSWORD, signUpEmail, signUpProblem } from '@/lib/sign-up';
import { supabase } from '@/lib/supabase';

type Message = { kind: 'error' | 'info'; text: string };

/**
 * Creating an account, on its own screen (opened from sign-in): the email
 * and the password are each typed twice and must match before anything is
 * sent. Supabase then sends a confirmation email.
 */
export default function SignUpScreen() {
  const theme = useTheme();
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [emailAgain, setEmailAgain] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [created, setCreated] = useState(false);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  }

  async function signUp() {
    const form = { email, emailAgain, password, passwordAgain };
    const problem = signUpProblem(form);
    if (problem) {
      setMessage({ kind: 'error', text: t(problem, { n: MIN_PASSWORD }) });
      return;
    }
    setBusy(true);
    setMessage(null);
    const { data, error } = await supabase.auth.signUp({ email: signUpEmail(form), password });
    setBusy(false);
    if (error) {
      setMessage({
        kind: 'error',
        text: error.code === 'signup_disabled' ? t('signIn.signupDisabled') : error.message,
      });
    } else if (!data.session) {
      // Supabase requires email confirmation by default: no session until then.
      setCreated(true);
      setMessage({ kind: 'info', text: t('signIn.created') });
    }
    // With a session the root layout switches to the app on its own.
  }

  const filled = email.trim() !== '' && emailAgain.trim() !== '' && password !== '' && passwordAgain !== '';

  return (
    <ThemedView style={styles.container}>
      <AppBackground />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.form}>
          <ThemedText type="subtitle">{t('signUp.title')}</ThemedText>

          {!created && (
            <>
              <TextField
                label={t('signIn.email')}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                inputMode="email"
              />
              <TextField
                label={t('signUp.emailAgain')}
                value={emailAgain}
                onChangeText={setEmailAgain}
                autoCapitalize="none"
                autoComplete="off"
                keyboardType="email-address"
                inputMode="email"
              />
              <TextField
                label={t('signUp.password', { n: MIN_PASSWORD })}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
              />
              <TextField
                label={t('signUp.passwordAgain')}
                value={passwordAgain}
                onChangeText={setPasswordAgain}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                onSubmitEditing={filled && !busy ? signUp : undefined}
              />
            </>
          )}

          {message && (
            <ThemedText
              type="small"
              style={{ color: message.kind === 'error' ? theme.danger : theme.textSecondary }}>
              {message.text}
            </ThemedText>
          )}

          {created ? (
            <Button title={t('signUp.toSignIn')} onPress={back} />
          ) : (
            <>
              <Button title={t('signIn.create')} onPress={signUp} disabled={!filled || busy} busy={busy} />
              <Pressable onPress={back} accessibilityRole="button" hitSlop={Spacing.two} style={styles.link}>
                <ThemedText type="small" style={{ color: theme.tint }}>
                  {t('signUp.haveAccount')}
                </ThemedText>
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, padding: Spacing.four, alignItems: 'center', justifyContent: 'center' },
  form: { width: '100%', maxWidth: MaxContentWidth / 2, gap: Spacing.three },
  link: { alignSelf: 'center' },
});
