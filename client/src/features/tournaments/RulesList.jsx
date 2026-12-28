import { ArrowLeftRight, Award, BrickWall, CircleDot, Clock3, Hand, Minus, ShieldAlert, Shuffle, Swords, Trophy, UserRound, Users } from 'lucide-react';
import { ruleLines } from '@cricket/shared';
import { PagedList } from '../../components/PagedList.jsx';

const ICONS = {
  players: Users, overs: Clock3, bowling: CircleDot, wide: ArrowLeftRight, noBall: ShieldAlert, lastMan: UserRound, wicket: Minus, wall: BrickWall,
  league: Users, draw: Shuffle, out: Swords, semis: Swords, q1: Swords, elim: Swords, q2: Swords, final: Trophy, tie: Award,
};

// lines: [{ key, title, text }], title being optional. The rules of play, unless others are given.
export function RulesList({ rules, lines = ruleLines(rules), row = 3 }) {
  return (
    <PagedList
      label="Rules"
      items={lines}
      row={row}
      maxRow={row + 0.5}
      column={22}
      renderItem={({ key, title, text }, index) => {
        const Icon = ICONS[key] ?? Hand;
        return (
          <li key={index} className="flex border-b border-zinc-100">
            <span className="flex min-w-0 items-center gap-3 text-[15px] leading-tight">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-100 text-primary-700">
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className={`min-w-0 break-words ${title ? '' : 'line-clamp-2'}`}>
                {title && <b className="block font-extrabold text-ink-950">{title}</b>}
                {title ? <span className="mt-0.5 line-clamp-2 text-sm text-zinc-600">{text}</span> : text}
              </span>
            </span>
          </li>
        );
      }}
    />
  );
}
