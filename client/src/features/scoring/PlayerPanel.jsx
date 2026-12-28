import { PagedList } from '../../components/PagedList.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';
import { Panel } from './Panel.jsx';

// players: [{ id, name, role, isCaptain, note, disabled }]
export function PlayerPanel({ title, detail, players, onPick, onBack, action }) {
  return (
    <Panel title={title} detail={detail} onBack={onBack} action={action}>
      <PagedList
        key={title}
        label={title}
        items={players}
        row={3.375}
        column={15}
        renderItem={({ id, name, note, disabled, ...player }) => (
          <li key={id} className="py-0.75">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(id)}
              className="flex h-full w-full items-center justify-between gap-3 rounded-lg bg-primary-50 px-3 text-left transition-colors enabled:hover:bg-primary-100 disabled:opacity-50"
            >
              <span className="flex min-w-0 items-center gap-2 text-primary-600">
                <span className="truncate font-bold text-ink-950">{name}</span>
                <PlayerMarks player={player} />
              </span>
              {note && <span className="shrink-0 text-sm text-zinc-600 tabular-nums">{note}</span>}
            </button>
          </li>
        )}
      />
    </Panel>
  );
}
