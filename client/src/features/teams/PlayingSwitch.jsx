import { Check } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { findMe, withMe, withoutMe } from './squadRows.js';

// Puts the person adding the team in its first row, linked to their account. leads: as its captain.
export function PlayingSwitch({ rows, leads = false, onChange }) {
  const { user } = useAuth();
  const checked = Boolean(findMe(rows));
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(checked ? withoutMe(rows) : withMe(rows, user.name, { leads }))}
      className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-bold transition-colors ${checked ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-700 hover:bg-primary-100'}`}
    >
      <span className={`grid size-5 place-items-center rounded-full ${checked ? 'bg-highlight-400 text-ink-950' : 'bg-white ring-1 ring-primary-200 ring-inset'}`}>
        {checked && <Check size={14} strokeWidth={3} aria-hidden="true" />}
      </span>
      I’m playing
    </button>
  );
}
