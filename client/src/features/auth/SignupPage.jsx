import { Lock, Mail, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { signupSchema } from '@cricket/shared';
import { splitCharacters } from '../../components/PlateText.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { GoogleSignIn } from './GoogleSignIn.jsx';

const MAX_PLATES = 10;
const FIELDS = [
  { name: 'name', label: 'Full name', icon: User, type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', icon: Mail, type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
    icon: Lock,
    type: 'password',
    autoComplete: 'new-password',
    hint: 'At least 8 characters',
  },
];

export function SignupPage() {
  usePageTitle('Create an account');
  const { signUp } = useAuth();
  const { state } = useLocation();
  const [name, setName] = useState('');

  // The visitor's own name goes up on the board as they type it.
  const board = [
    { id: 'next', word: 'Next in', tone: 'light' },
    { id: 'name', word: splitCharacters(name.trim().split(/\s+/)[0]).slice(0, MAX_PLATES).join(''), tone: 'highlight' },
  ];

  return (
    <AuthLayout board={board} title="Create your account">
      <GoogleSignIn />
      <AuthForm
        fields={FIELDS}
        schema={signupSchema}
        submitLabel="Create account"
        busyLabel="Creating account…"
        onSubmit={signUp}
        onValuesChange={(values) => setName(values.name)}
      />
      <p className="mt-2 text-center text-slate-600 sm:mt-4">
        Already have an account?{' '}
        <Link to="/login" state={state} className="inline-block py-2 font-bold text-primary-700 underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
