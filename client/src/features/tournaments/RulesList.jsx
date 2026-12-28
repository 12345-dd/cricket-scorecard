import { ArrowLeftRight, BrickWall, CircleDot, Clock3, Hand, Minus, ShieldAlert, UserRound, Users } from 'lucide-react';
import { ruleLines } from '@cricket/shared';
import { PagedList } from '../../components/PagedList.jsx';

const ICONS = {
  players: Users, overs: Clock3, bowling: CircleDot, wide: ArrowLeftRight, noBall: ShieldAlert, lastMan: UserRound, wicket: Minus, wall: BrickWall,
};

// large: taller tiles, for a page of their own.
export function RulesList({ rules, large = false }) {
  return (
    <PagedList
      label="Rules"
      items={ruleLines(rules)}
      row={large ? 4.25 : 3}
      maxRow={large ? 6.5 : 3.5}
      column={large ? 19 : 22}
      cards={large}
      renderItem={({ key, text }, index) => {
        const Icon = ICONS[key] ?? Hand;
        return (
          <li key={index} className={large ? 'py-1.5' : 'flex border-b border-zinc-100'}>
            <span className={`flex min-w-0 items-center gap-3 leading-tight ${large ? 'h-full rounded-2xl bg-white px-4 font-semibold shadow-card ring-1 ring-ink-950/5' : 'text-[15px]'}`}>
              <span className={`grid shrink-0 place-items-center rounded-full bg-primary-100 text-primary-700 ${large ? 'size-10' : 'size-8'}`}>
                <Icon size={large ? 20 : 16} aria-hidden="true" />
              </span>
              <span className="line-clamp-2 min-w-0 break-words">{text}</span>
            </span>
          </li>
        );
      }}
    />
  );
}
