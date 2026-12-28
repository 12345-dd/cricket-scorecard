import { ChartNoAxesColumn, CircleUserRound, LayoutDashboard, Plus, Trophy } from 'lucide-react';

// The bottom bar shows every item, using `short` when the label is too long for a phone.
export const NAV_SECTIONS = [
  { title: 'Overview', items: [{ label: 'Dashboard', short: 'Home', icon: LayoutDashboard, to: '/dashboard' }] },
  {
    title: 'Manage',
    items: [
      { label: 'Tournaments', icon: Trophy, to: '/tournaments', isActive: (path) => path.startsWith('/tournaments') && path !== '/tournaments/new' },
      { label: 'New tournament', short: 'New', icon: Plus, to: '/tournaments/new' },
    ],
  },
  {
    title: 'You',
    items: [
      { label: 'My cricket', icon: ChartNoAxesColumn, to: '/career' },
      { label: 'Account', icon: CircleUserRound, to: '/account' },
    ],
  },
];

export const isItemActive = (item, path) => item.isActive?.(path) ?? path === item.to;
