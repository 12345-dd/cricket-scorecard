import { Link } from 'react-router';
import { Logo } from './Logo.jsx';

// For pages opened from a link, with or without an account.
export function PublicPage({ children }) {
  return (
    <div className="inside flex h-dvh flex-col">
      <div className="flex h-14 shrink-0 items-center border-b border-slate-200/80 bg-white px-4 sm:px-6 short:h-12">
        <Link to="/dashboard" aria-label="Cricket Scorecard home" className="rounded-lg">
          <Logo />
        </Link>
      </div>
      <main className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-3 overflow-y-auto p-3 sm:gap-4 sm:p-5 short:gap-2.5 short:p-2.5">
        {children}
      </main>
    </div>
  );
}
