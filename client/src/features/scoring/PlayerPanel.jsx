import { PagedList } from '../../components/PagedList.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { CaptainBadge, ROLE_LABELS, RoleIcon } from '../../components/PlayerRole.jsx';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { Panel } from './Panel.jsx';

// players: [{ id, name, role, isCaptain, note, disabled }]. look: their team's, from teamLook.
export function PlayerPanel({ title, detail, step, players, look, onPick, onBack, action }) {
  const isWide = useMediaQuery('(min-width: 40rem)');
  return (
    <Panel title={title} detail={detail} step={step} onBack={onBack} action={action}>
      <PagedList
        key={title}
        label={title}
        items={players}
        row={3.75}
        maxRow={10}
        column={isWide ? 14 : 9}
        cards
        renderItem={({ id, name, role, isCaptain, note, disabled }) => (
          <li key={id} className="[container-type:size] py-1">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(id)}
              className="group flex h-full w-full items-center gap-2 overflow-hidden rounded-2xl bg-linear-to-br from-primary-50 to-primary-100/70 px-2 text-left sm:gap-3 sm:px-3 ring-1 ring-primary-200/70 transition ring-inset enabled:hover:from-white enabled:hover:to-white enabled:hover:shadow-card enabled:hover:ring-2 enabled:hover:ring-primary-500 disabled:opacity-45 motion-safe:enabled:active:scale-[0.98] sm:airy:gap-4 sm:airy:px-5"
            >
              <PlayerBadge name={name} look={look} className="size-8 text-xs shadow-card sm:size-10 sm:text-sm sm:airy:size-16 sm:airy:text-2xl" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex min-w-0 items-center gap-2">
                  <span title={name} className={`${role || note ? 'line-clamp-1 break-all' : 'line-clamp-2 break-words'} font-extrabold text-ink-950 max-sm:text-[15px] max-sm:leading-tight sm:line-clamp-1 sm:airy:text-xl sm:airy:line-clamp-2`}>{name}</span>
                  {isCaptain && <CaptainBadge />}
                </span>
                {(role || note) && (
                  <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-zinc-600 tabular-nums max-sm:text-xs airy:mt-1.5 airy:text-base">
                    {role && <RoleIcon role={role} className="size-4 text-primary-600 airy:size-5" />}
                    <span className="truncate">{note || ROLE_LABELS[role]}</span>
                  </span>
                )}
              </span>
            </button>
          </li>
        )}
      />
    </Panel>
  );
}
