import { Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { forgotPasswordSchema, newPasswordSchema, RESET_CODE } from '@cricket/shared';
import { checkResetCode, sendResetCode } from '../../lib/api.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { CodeForm } from './CodeForm.jsx';

const BOARD = [
  { id: 'second', word: 'Second', tone: 'light' },
  { id: 'innings', word: 'innings', tone: 'highlight' },
];
const EMAIL = [{ name: 'email', label: 'Email', icon: Mail, type: 'email', autoComplete: 'email' }];
const PASSWORD = [{ name: 'password', label: 'New password', icon: Lock, type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' }];
const TITLES = { email: 'Forgot your password?', code: 'Enter your code', password: 'Choose a new password' };

// Email, then the code sent to it, then a new password. Saving it logs them in, which opens the dashboard.
export function ForgotPasswordPage() {
  usePageTitle('Forgot password');
  const { resetPassword } = useAuth();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');

  async function ask(details) {
    await sendResetCode(details.email);
    setEmail(details.email);
    setStep('code');
  }

  async function check(typed) {
    await checkResetCode({ email, code: typed });
    setCode(typed);
    setStep('password');
  }

  async function save({ password }) {
    try {
      await resetPassword({ email, code, password });
    } catch (error) {
      if (error.code !== 'WRONG_CODE') throw error;
      // The code ran out while they were choosing.
      setProblem(error.message);
      setStep('code');
    }
  }

  return (
    <AuthLayout board={BOARD} title={TITLES[step]}>
      {step === 'email' && (
        <>
          <p className="mb-4 text-zinc-600">Enter your email, and we’ll send you a {RESET_CODE.length}-digit code.</p>
          <AuthForm key="email" fields={EMAIL} schema={forgotPasswordSchema} submitLabel="Send the code" busyLabel="Sending…" onSubmit={ask} />
        </>
      )}
      {step === 'code' && (
        <>
          <p className="mb-4 text-zinc-600">
            If <b className="break-words text-ink-950">{email}</b> has an account, a code is on its way. It works for {RESET_CODE.minutes} minutes. Look in spam too.
          </p>
          <CodeForm problem={problem} onCheck={check} onResend={() => sendResetCode(email)} />
        </>
      )}
      {step === 'password' && (
        <>
          <p className="mb-4 text-zinc-600">You’ll be logged out on your other devices.</p>
          <AuthForm key="password" fields={PASSWORD} schema={newPasswordSchema} submitLabel="Save and log in" busyLabel="Saving…" onSubmit={save} />
        </>
      )}
      <p className="mt-1 text-center sm:mt-2">
        <Link to="/login" className="inline-block py-2 font-bold text-primary-700 underline-offset-4 hover:underline">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
