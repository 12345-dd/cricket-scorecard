import { Link, useLocation } from 'react-router';
import { isItemActive, NAV_SECTIONS } from './navItems.js';

const ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

// Phones and tablets: the main sections, where the thumb reaches.
export function BottomNav() {
  const { pathname } = useLocation();

  return (
    <nav aria-label="Main" className="shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col">
        {ITEMS.map((item) => {
          const active = isItemActive(item, pathname);
          const { icon: Icon } = item;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-1.5 text-xs font-bold ${active ? 'text-ink-950' : 'text-slate-600'}`}
              >
                <span className={`grid h-8 w-13 place-items-center rounded-full transition-colors ${active ? 'bg-primary-600 text-highlight-400' : ''}`}>
                  <Icon size={22} aria-hidden="true" />
                </span>
                {item.short ?? item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
