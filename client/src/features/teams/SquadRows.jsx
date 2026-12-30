import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MAX_SQUAD } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { ROLE_LABELS, RoleIcon } from '../../components/PlayerRole.jsx';
import { plural } from '../../lib/format.js';
import { addRow, isFilled, pasteNames, updateRow } from './squadRows.js';

const SHORT = { BATTER: 'Bat', BOWLER: 'Bowl', ALL_ROUNDER: 'All', KEEPER: 'Keep' };
const ROLES = Object.entries(ROLE_LABELS);
const ROW_REM = 3.25;

const pickClass = (picked) =>
  picked ? 'bg-primary-600 text-highlight-400' : 'bg-primary-50 text-primary-600 hover:bg-primary-100 disabled:opacity-45 disabled:hover:bg-primary-50';

// Large screens: one tap for each role.
function RoleButtons({ who, role, disabled, onPick }) {
  return (
    <div role="group" aria-label={`Role of ${who}`} className="flex shrink-0 gap-1 max-sm:hidden">
      {ROLES.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={role === key}
          disabled={disabled}
          onClick={() => onPick(role === key ? null : key)}
          className={`grid size-10 place-items-center rounded-control transition-colors ${pickClass(role === key)}`}
        >
          <RoleIcon role={key} />
        </button>
      ))}
    </div>
  );
}

// Phones: the phone's own list.
function RoleSelect({ who, role, disabled, onPick }) {
  return (
    <span className={`relative flex h-10 w-19 shrink-0 items-center justify-center gap-1.5 rounded-control text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-highlight-400 sm:hidden ${disabled ? 'opacity-45' : ''} ${pickClass(Boolean(role))}`}>
      {role && <RoleIcon role={role} className="size-4.5" />}
      <span className={role ? 'text-white' : undefined}>{role ? SHORT[role] : 'Role'}</span>
      <select
        aria-label={`Role of ${who}`}
        disabled={disabled}
        value={role ?? ''}
        onChange={({ target }) => onPick(target.value || null)}
        className="absolute inset-0 size-full cursor-pointer text-base text-zinc-900 opacity-0"
      >
        <option value="">No role</option>
        {ROLES.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </span>
  );
}

function SquadRow({ number, row, focused, onFocused, onChange, onPaste, onEnter }) {
  const input = useRef(null);
  const who = row.name.trim() || `player ${number}`;
  const empty = !isFilled(row);

  useEffect(() => {
    if (!focused) return;
    input.current.focus();
    onFocused();
  }, [focused, onFocused]);

  return (
    <li className="flex items-center gap-1.5 sm:gap-2">
      <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold tabular-nums ${empty ? 'bg-primary-100 text-primary-700' : 'bg-primary-600 text-white'}`}>{number}</span>
      <input
        ref={input}
        aria-label={`Name of player ${number}`}
        placeholder={`Player ${number}`}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={60}
        readOnly={row.isMe}
        value={row.name}
        onChange={({ target }) => onChange({ name: target.value })}
        onPaste={(event) => {
          const text = event.clipboardData.getData('text');
          if (row.isMe || !text.trim().includes('\n')) return;
          event.preventDefault();
          onPaste(text);
        }}
        onKeyDown={(event) => {
          // Enter goes to the next player, so it cannot save half a team.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter();
        }}
        className="h-10 w-full min-w-0 flex-1 rounded-xl border border-primary-200 bg-primary-50/60 px-3 text-base font-semibold text-zinc-900 placeholder:font-normal placeholder:text-zinc-500 read-only:bg-white hover:border-primary-500"
      />
      <RoleButtons who={who} role={row.role} disabled={empty} onPick={(role) => onChange({ role })} />
      <RoleSelect who={who} role={row.role} disabled={empty} onPick={(role) => onChange({ role })} />
      <button
        type="button"
        aria-label={`Captain: ${who}`}
        title="Captain"
        aria-pressed={row.isCaptain}
        disabled={empty}
        onClick={() => onChange({ isCaptain: !row.isCaptain })}
        className={`grid size-10 shrink-0 place-items-center rounded-full border-2 font-extrabold transition-colors disabled:opacity-45 ${row.isCaptain ? 'border-highlight-400 bg-highlight-400 text-ink-950' : 'border-primary-200 text-primary-600 enabled:hover:border-highlight-400'}`}
      >
        C
      </button>
    </li>
  );
}

function Legend() {
  return (
    <p aria-hidden="true" className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-zinc-600 max-sm:hidden">
      {ROLES.map(([key, label]) => (
        <span key={key} className="flex items-center gap-1.5">
          <RoleIcon role={key} className="size-4.5 text-primary-600" />
          {label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="grid size-5 place-items-center rounded-full bg-highlight-400 text-xs font-extrabold text-ink-950">C</span>
        Captain
      </span>
    </p>
  );
}

// More rows than this are easier to fill in side by side, in a wide dialog.
export const isLong = (count) => count > 6;

// A row for each player: name, role and captain. rows: from squadRows.js. wanted: how many players to aim for.
// after: how many players the team has already. extra: shown above the rows, at the end.
// It takes the height its rows need, or what there is, and turns pages when they do not fit.
export function SquadRows({ rows, wanted, after = 0, extra, error, onChange }) {
  // { index } of the row to show and type in next.
  const [jump, setJump] = useState(null);
  const [landed] = useState(() => () => setJump(null));
  const count = rows.filter(isFilled).length;
  const rowsHigh = (columns) => `${(Math.ceil(rows.length / columns) + 1) * ROW_REM}rem`;
  const goTo = (index) => setJump({ index });

  return (
    <div role="group" aria-label="Players" className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-zinc-700">
          Players{' '}
          <span role="status" className="font-normal text-zinc-600 tabular-nums">
            {count > wanted ? `${wanted} and ${plural(count - wanted, 'substitute')}` : `${count} of ${wanted}`}
          </span>
        </p>
        <Legend />
        {extra}
      </div>
      <div
        style={{ '--one': rowsHigh(1), '--large': rowsHigh(isLong(wanted) ? 2 : 1) }}
        className="flex min-h-28 shrink grow basis-(--one) flex-col lg:basis-(--large)"
      >
        <PagedList
          label="Players"
          items={rows}
          row={2.75}
          maxRow={ROW_REM}
          column={25}
          reveal={jump}
          action={
            <Button variant="secondary" disabled={rows.length >= MAX_SQUAD} aria-label="Add a substitute" className="ml-auto shrink-0 px-3.5" onClick={() => { onChange(addRow(rows)); goTo(rows.length); }}>
              <Plus size={18} aria-hidden="true" />
              <span className="sm:hidden">Sub</span>
              <span className="max-sm:hidden">Add a substitute</span>
            </Button>
          }
          renderItem={(row, index) => (
            <SquadRow
              key={row.id}
              number={after + index + 1}
              row={row}
              focused={jump?.index === index}
              onFocused={landed}
              onChange={(changes) => onChange(updateRow(rows, row.id, changes))}
              onPaste={(text) => onChange(pasteNames(rows, row.id, text))}
              onEnter={() => index + 1 < rows.length && goTo(index + 1)}
            />
          )}
        />
      </div>
      {error ? (
        <p role="alert" className="shrink-0 text-sm font-semibold text-red-700">{error}</p>
      ) : (
        <p className="shrink-0 text-sm text-zinc-600 short:hidden">You can leave some empty and add them later, or paste a list of names.</p>
      )}
    </div>
  );
}
