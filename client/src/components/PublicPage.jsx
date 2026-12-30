import { APP_NAME } from '@cricket/shared';
import { Link } from 'react-router';
import { Logo } from './Logo.jsx';

// For pages opened from a link, with or without an account.
// nav: in the middle of the top bar. actions: at its end. isWide: uses the whole width, and shortens the logo on phones.
export function PublicPage({ nav, actions, isWide = false, children }) {
  return (
    <div className="inside flex h-dvh flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white px-4 sm:px-6 short:h-12">
        <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-lg">
          <span className={isWide ? 'max-sm:hidden' : undefined}>
            <Logo />
          </span>
          {isWide && (
            <span className="sm:hidden">
              <Logo showName={false} />
            </span>
          )}
        </Link>
        {nav}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <main className={`mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto p-3 sm:p-5 short:p-2.5 ${isWide ? 'max-w-[110rem]' : 'max-w-5xl'}`}>
        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4 short:gap-2.5 flat:h-144 flat:flex-none">{children}</div>
      </main>
    </div>
  );
}
