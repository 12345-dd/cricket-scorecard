import { Mail, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { forgotPasswordSchema } from '@cricket/shared';
import { askForPasswordReset } from '../../lib/api.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';

const BOARD = [
  { id: 'second', word: 'Second', tone: 'light' },
  { id: 'innings', word: 'innings', tone: 'highlight' },
];
const FIELDS = [{ name: 'email', label: 'Email', icon: Mail, type: 'email', autoComplete: 'email' }];

export function ForgotPasswordPage() {
  usePageTitle('Forgot password');
  const [sentTo, setSentTo] = useState(null);

  async function ask({ email }) {
    await askForPasswordReset(email);
    setSentTo(email);
  }

  return (
    <AuthLayout board={BOARD} title={sentTo ? 'Check your email' : 'Forgot your password?'}>
      {sentTo ? (
        <div role="status" className="flex items-start gap-3.5 rounded-2xl bg-primary-50 p-4 text-zinc-700">
          <MailCheck size={24} aria-hidden="true" className="mt-0.5 shrink-0 text-primary-600" />
          <p className="min-w-0">
            If <b className="break-words text-ink-950">{sentTo}</b> has an account, a link to choose a new password is on its way. It works for one hour. Look in your spam folder too.
          </p>
        </div>
      ) : (
        <>
          <p className="mb-4 text-zinc-600">Enter your email, and we’ll send you a link to choose a new one.</p>
          <AuthForm fields={FIELDS} schema={forgotPasswordSchema} submitLabel="Send the link" busyLabel="Sending…" onSubmit={ask} />
        </>
      )}
      <p className="mt-2 text-center sm:mt-4">
        <Link to="/login" className="inline-block py-2 font-bold text-primary-700 underline-offset-4 hover:underline">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
