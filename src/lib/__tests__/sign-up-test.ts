import { signUpEmail, signUpProblem, type SignUpForm } from '@/lib/sign-up';

const form = (change: Partial<SignUpForm> = {}): SignUpForm => ({
  email: 'carl@example.com',
  emailAgain: 'carl@example.com',
  password: 'secret1',
  passwordAgain: 'secret1',
  ...change,
});

describe('signUpProblem', () => {
  it('accepts a form typed the same twice', () => {
    expect(signUpProblem(form())).toBeNull();
  });

  it('ignores spaces and capitals in the email', () => {
    expect(signUpProblem(form({ emailAgain: ' Carl@Example.com ' }))).toBeNull();
    expect(signUpEmail({ email: ' Carl@Example.com' })).toBe('carl@example.com');
  });

  it('finds an email that is not one', () => {
    expect(signUpProblem(form({ email: 'carl@example', emailAgain: 'carl@example' }))).toBe(
      'signUp.emailInvalid',
    );
  });

  it('finds emails that differ', () => {
    expect(signUpProblem(form({ emailAgain: 'carl@exampel.com' }))).toBe('signUp.emailMismatch');
  });

  it('finds a short password', () => {
    expect(signUpProblem(form({ password: 'abc', passwordAgain: 'abc' }))).toBe('signUp.passwordShort');
  });

  it('compares passwords exactly', () => {
    expect(signUpProblem(form({ passwordAgain: 'Secret1' }))).toBe('signUp.passwordMismatch');
  });
});
