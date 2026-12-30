import { APP_NAME } from '@cricket/shared';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { formatToday } from '../lib/format.js';
import { initials } from '../lib/initials.js';
import { Logo } from './Logo.jsx';

const TITLE = 'truncate text-lg font-extrabold text-ink-950';

// A top bar, then a body that takes exactly the space left.
// Pages with a Hero have their main heading there, and set hasHero. back: { to, label }
// status: shown in the top bar. actions: buttons there on phones, where the Hero has no room for them.
export function Page({ title, hasHero = false, back, status, actions, children }) {
  const { user } = useAuth();
  const Title = hasHero ? 'p' : 'h1';

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white px-4 sm:px-6 lg:h-16 short:h-12">
        <div className="flex min-w-0 items-center gap-3">
          {back ? (
            <Link to={back.to} aria-label={back.label} title={back.label} className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-950 ring-1 ring-primary-200 ring-inset hover:bg-primary-50">
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/dashboard" aria-label={`${APP_NAME} home`} className="rounded-lg lg:hidden">
              <Logo showName={false} />
            </Link>
          )}
          <Title className={TITLE}>{title}</Title>
        </div>
        <div className="flex items-center gap-3">
          {status}
          {actions && <div className="flex gap-2 sm:hidden">{actions}</div>}
          <p className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-semibold text-zinc-600 md:flex">
            <CalendarDays size={16} className="text-ink-950" aria-hidden="true" />
            {formatToday()}
          </p>
          <Link to="/account" aria-label={`Your account, ${user.name}`} className="grid size-10 place-items-center rounded-full bg-primary-600 text-sm font-extrabold text-highlight-400">
            {initials(user.name)}
          </Link>
        </div>
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto p-3 sm:p-5 short:p-2.5">
        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4 short:gap-2.5 flat:h-144 flat:flex-none">{children}</div>
      </div>
    </div>
  );
}
