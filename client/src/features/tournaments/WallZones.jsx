import { BrickWall, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '../../components/Button.jsx';
import { PagedList } from '../../components/PagedList.jsx';

const MAX_WALLS = 8;
const RUNS = [1, 2, 3, 4, 5, 6];
const FIELD = 'h-11 rounded-xl border bg-primary-50/60 px-3 text-base';

const labelError = (errors, index) => errors[`rules.wallZones.${index}.label`];

function WallRow({ zone, number, invalid, onChange, onRemove }) {
  return (
    <li className="flex items-center gap-2">
      <input
        aria-label={`Wall ${number} name`}
        aria-invalid={invalid}
        placeholder={invalid ? 'Name this wall' : 'Side wall'}
        value={zone.label}
        onChange={({ target }) => onChange({ label: target.value })}
        className={`min-w-0 flex-1 ${FIELD} ${invalid ? 'border-red-500 placeholder:text-red-700' : 'border-primary-200 placeholder:text-zinc-500'}`}
      />
      <select
        aria-label={`Wall ${number} runs`}
        value={zone.runs}
        onChange={({ target }) => onChange({ runs: Number(target.value) })}
        className={`font-semibold ${FIELD} border-primary-200`}
      >
        {RUNS.map((runs) => (
          <option key={runs} value={runs}>
            {runs} {runs === 1 ? 'run' : 'runs'}
          </option>
        ))}
      </select>
      <IconButton icon={Trash2} label={`Remove wall ${number}`} variant="danger" onClick={onRemove} />
    </li>
  );
}

export function WallZones({ zones, onChange, errors }) {
  const firstError = zones.findIndex((_, index) => labelError(errors, index));
  const [reveal, setReveal] = useState(null);
  const box = useRef(null);
  const added = useRef(false);

  // Turn to the first unnamed wall, in case it is on another page.
  useEffect(() => {
    if (firstError >= 0) setReveal({ index: firstError });
  }, [firstError]);

  // Once a new wall is on screen, its name can be typed straight away.
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    // The list turns to its page first.
    requestAnimationFrame(() => box.current?.querySelector('li:last-child input')?.focus());
  }, [reveal]);

  function add() {
    const used = zones.map((zone) => Number(zone.id.replace('wall-', '')) || 0);
    onChange([...zones, { id: `wall-${Math.max(0, ...used) + 1}`, label: '', runs: 1 }]);
    added.current = true;
    setReveal({ index: zones.length });
  }

  return (
    <fieldset ref={box} className="flex min-h-44 flex-1 flex-col">
      <legend className="sr-only">Wall runs</legend>
      <div className="mb-1 flex items-center justify-between gap-3">
        <p>
          <span className="block font-semibold">Wall runs</span>
          <span className="block text-sm text-zinc-600">For hitting a wall off the bat</span>
        </p>
        {zones.length < MAX_WALLS && (
          <Button variant="secondary" onClick={add}>
            <Plus size={18} aria-hidden="true" />
            Add wall
          </Button>
        )}
      </div>
      {zones.length === 0 && (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 rounded-2xl bg-primary-50 p-4 text-center">
          <BrickWall size={40} aria-hidden="true" className="text-primary-600 short:hidden" />
          <p className="font-bold text-ink-950">No walls score runs</p>
          <p className="max-w-xs text-sm text-zinc-600">Playing in a net or a box? Add each wall and the runs it gives.</p>
        </div>
      )}
      {zones.length > 0 && (
        <PagedList
          label="Walls"
          items={zones}
          row={3.25}
          reveal={reveal}
          renderItem={(zone, index) => (
            <WallRow
              key={zone.id}
              zone={zone}
              number={index + 1}
              invalid={Boolean(labelError(errors, index))}
              onChange={(change) => onChange(zones.map((item, i) => (i === index ? { ...item, ...change } : item)))}
              onRemove={() => onChange(zones.filter((_, i) => i !== index))}
            />
          )}
        />
      )}
    </fieldset>
  );
}
