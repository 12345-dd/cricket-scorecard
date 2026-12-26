import { Lock, Mail } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { loginSchema } from '@cricket/shared';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { GoogleSignIn } from './GoogleSignIn.jsx';

const BOARD = [
  { id: 'ready', word: 'Ready to', tone: 'light' },
  { id: 'play', word: 'play', tone: 'highlight' },
];

const FIELDS = [
  { name: 'email', label: 'Email', icon: Mail, type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', icon: Lock, type: 'password', autoComplete: 'current-password' },
];

export function LoginPage() {
  usePageTitle('Log in');
  const { logIn } = useAuth();
  const { state } = useLocation();

  return (
    <AuthLayout board={BOARD} title="Welcome back">
      <GoogleSignIn />
      <AuthForm fields={FIELDS} schema={loginSchema} submitLabel="Log in" busyLabel="Logging in…" onSubmit={logIn} />
      <p className="mt-2 text-center text-slate-600 sm:mt-4">
        New here?{' '}
        <Link to="/signup" state={state} className="inline-block py-2 font-bold text-primary-700 underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
