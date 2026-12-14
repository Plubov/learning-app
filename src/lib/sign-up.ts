/**
 * Checking the new-account form before it is sent: the email and the
 * password are each typed twice, so a typo does not lock the learner out.
 * Pure, so it can be tested.
 */

/** Supabase Auth's default minimum password length. */
export const MIN_PASSWORD = 6;

export type SignUpForm = {
  email: string;
  emailAgain: string;
  password: string;
  passwordAgain: string;
};

/** What is wrong with the form (an i18n key), or null when it can be sent. */
export type SignUpProblem =
  'signUp.emailInvalid' | 'signUp.emailMismatch' | 'signUp.passwordShort' | 'signUp.passwordMismatch';

/** Emails are compared without spaces around them and without case. */
const cleanEmail = (email: string) => email.trim().toLowerCase();

export function signUpProblem(form: SignUpForm): SignUpProblem | null {
  const email = cleanEmail(form.email);
  // Only a rough check; the confirmation email proves the address.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'signUp.emailInvalid';
  if (email !== cleanEmail(form.emailAgain)) return 'signUp.emailMismatch';
  if (form.password.length < MIN_PASSWORD) return 'signUp.passwordShort';
  // Passwords are compared exactly: a space or capital letter counts.
  if (form.password !== form.passwordAgain) return 'signUp.passwordMismatch';
  return null;
}

/** The email as it is sent to Supabase. */
export function signUpEmail(form: Pick<SignUpForm, 'email'>): string {
  return cleanEmail(form.email);
}
