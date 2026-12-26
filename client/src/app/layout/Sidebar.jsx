import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Logo } from '../../components/Logo.jsx';
import { useAuth } from '../../features/auth/AuthContext.jsx';
import { initials } from '../../lib/initials.js';
import { isItemActive, NAV_SECTIONS } from './navItems.js';

function SidebarLink({ item, active, collapsed }) {
  const { label, icon: Icon, to } = item;
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? label : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg text-[14px] font-semibold transition-colors ${
        collapsed ? 'justify-center' : 'px-3.5'
      } ${active ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
    >
      <Icon size={19} aria-hidden="true" className={`shrink-0 ${active ? 'text-highlight-400' : 'text-slate-500'}`} />
      <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
    </Link>
  );
}

// Large screens only. Phones and tablets use BottomNav.
export function Sidebar({ collapsed, onToggle, onLogOut }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      className={`hidden shrink-0 flex-col border-r border-slate-200/80 bg-white motion-safe:transition-[width] motion-safe:duration-300 lg:flex ${collapsed ? 'w-20' : 'w-66'}`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${collapsed ? 'justify-center' : 'px-4'}`}>
        <Link to="/dashboard" aria-label="Cricket Scorecard home" className="rounded-lg">
          <Logo showName={!collapsed} />
        </Link>
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {NAV_SECTIONS.map(({ title, items }) => (
          <div key={title}>
            <p className={collapsed ? 'sr-only' : 'mb-1.5 px-3.5 text-xs font-bold text-slate-500'}>{title}</p>
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.to}>
                  <SidebarLink item={item} active={isItemActive(item, pathname)} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-slate-100 p-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex min-h-10 w-full items-center gap-3 rounded-lg text-[14px] font-semibold text-slate-600 hover:bg-slate-100 ${collapsed ? 'justify-center' : 'px-3.5'}`}
        >
          <ToggleIcon size={19} aria-hidden="true" className="text-slate-500" />
          {!collapsed && 'Collapse'}
        </button>
        <div className={`flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 ${collapsed ? 'flex-col p-1.5' : 'p-2.5'}`}>
          <span title={user.name} className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-600 text-xs font-extrabold text-highlight-400">
            {initials(user.name)}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm leading-tight font-bold">{user.name}</span>
              <span className="block truncate text-xs text-slate-600">{user.email}</span>
            </span>
          )}
          <button
            type="button"
            onClick={onLogOut}
            aria-label="Log out"
            title="Log out"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
