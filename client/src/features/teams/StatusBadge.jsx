import { TEAM_STATUS } from '@cricket/shared';

const BADGES = {
  [TEAM_STATUS.PENDING]: ['To approve', 'bg-highlight-300 text-ink-950'],
  [TEAM_STATUS.APPROVED]: ['Approved', 'bg-primary-100 text-primary-800'],
  [TEAM_STATUS.REJECTED]: ['Not approved', 'bg-red-100 text-red-800'],
};

export const statusLabel = (status) => BADGES[status][0];

export function StatusBadge({ status }) {
  const [label, colours] = BADGES[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${colours}`}>{label}</span>;
}
