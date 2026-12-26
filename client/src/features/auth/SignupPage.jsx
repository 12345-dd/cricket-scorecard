import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { signupSchema } from '@cricket/shared';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';

const FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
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
  const [first = '', ...rest] = name.trim().split(/\s+/);

  // The visitor's own name goes up on the board as they type it.
  const rows = [
    { id: 'top', word: 'Next in', tone: 'plate' },
    { id: 'middle', word: first, tone: 'paint' },
    { id: 'bottom', word: rest.at(-1) ?? '', tone: 'paint' },
  ];

  return (
    <AuthLayout
      rows={rows}
      title="Put your name on the board"
      intro="One account to organise, score and play."
    >
      <AuthForm
        fields={FIELDS}
        schema={signupSchema}
        submitLabel="Create account"
        busyLabel="Creating account…"
        onSubmit={signUp}
        onValuesChange={(values) => setName(values.name)}
      />
      <p className="mt-6">
        Already have an account?{' '}
        <Link to="/login" state={state} className="font-bold text-board underline underline-offset-4">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
