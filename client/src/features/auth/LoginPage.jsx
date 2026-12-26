import { Link, useLocation } from 'react-router';
import { loginSchema } from '@cricket/shared';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';

const ROWS = [
  { id: 'top', word: 'Ready', tone: 'plate' },
  { id: 'middle', word: 'to', tone: 'plate' },
  { id: 'bottom', word: 'play', tone: 'paint' },
];

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export function LoginPage() {
  usePageTitle('Log in');
  const { logIn } = useAuth();
  const { state } = useLocation();

  return (
    <AuthLayout rows={ROWS} title="Welcome back" intro="Log in to run your matches.">
      <AuthForm
        fields={FIELDS}
        schema={loginSchema}
        submitLabel="Log in"
        busyLabel="Logging in…"
        onSubmit={logIn}
      />
      <p className="mt-6">
        New here?{' '}
        <Link to="/signup" state={state} className="font-bold text-board underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
