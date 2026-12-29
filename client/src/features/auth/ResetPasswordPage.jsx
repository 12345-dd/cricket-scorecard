import { Lock } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { newPasswordSchema } from '@cricket/shared';
import { buttonClass } from '../../components/Button.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from './AuthContext.jsx';
import { AuthForm } from './AuthForm.jsx';
import { AuthLayout } from './AuthLayout.jsx';

const BOARD = [
  { id: 'back', word: 'Back', tone: 'light' },
  { id: 'in', word: 'in play', tone: 'highlight' },
];
const FIELDS = [{ name: 'password', label: 'New password', icon: Lock, type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' }];

// Opened from the email. The token is after the # of the address.
export function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const token = useLocation().hash.slice(1);

  async function save({ password }) {
    await resetPassword({ token, password });
    navigate('/dashboard', { replace: true });
  }

  return (
    <AuthLayout board={BOARD} title={token ? 'Choose a new password' : 'This link is not complete'}>
      {token ? (
        <>
          <p className="mb-4 text-zinc-600">You’ll be logged out on your other devices.</p>
          <AuthForm fields={FIELDS} schema={newPasswordSchema} submitLabel="Save and log in" busyLabel="Saving…" onSubmit={save} />
        </>
      ) : (
        <p className="mb-4 text-zinc-600">Open the link from the email again, or ask for a new one.</p>
      )}
      <p className="mt-2 text-center sm:mt-4">
        <Link to="/forgot-password" className={token ? 'inline-block py-2 font-bold text-primary-700 underline-offset-4 hover:underline' : `w-full ${buttonClass()}`}>
          Ask for a new link
        </Link>
      </p>
    </AuthLayout>
  );
}
