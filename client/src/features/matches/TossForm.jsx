import { Check } from 'lucide-react';
import { useState } from 'react';
import { fieldErrors, minimumSide, TOSS_DECISION, tossSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError } from '../../components/PageState.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';

const STEPS = ['home', 'away', 'toss'];

// Starts from the side already saved, or the whole squad when there is no choice to make.
function startingPicks({ squads, sides, rules }, side) {
  if (sides[side].length > 0) return sides[side].map(({ id }) => id);
  return squads[side].length <= rules.playersPerSide ? squads[side].map(({ id }) => id) : [];
}

function PlayerPicker({ label, squad, picks, limit, onChange }) {
  const full = picks.length >= limit;
  return (
    <PagedList
      label={label}
      items={squad}
      row={3.25}
      column={15}
      renderItem={({ id, name }) => {
        const picked = picks.includes(id);
        return (
          <li key={id} className="py-0.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={picked}
              disabled={full && !picked}
              onClick={() => onChange(picked ? picks.filter((other) => other !== id) : [...picks, id])}
              className={`flex h-full w-full items-center gap-3 rounded-lg px-3 text-left font-semibold transition-colors disabled:opacity-45 ${picked ? 'bg-primary-600 text-white' : 'bg-primary-50 text-ink-900 enabled:hover:bg-primary-100'}`}
            >
              <span className={`grid size-6 shrink-0 place-items-center rounded-md ${picked ? 'bg-highlight-400 text-ink-950' : 'bg-white ring-1 ring-primary-200 ring-inset'}`}>
                {picked && <Check size={16} strokeWidth={3} aria-hidden="true" />}
              </span>
              <span className="truncate">{name}</span>
            </button>
          </li>
        );
      }}
    />
  );
}

function Choice({ legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{legend}</legend>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`min-h-14 min-w-0 rounded-xl px-3 text-lg leading-tight font-bold break-words transition-colors ${value === option.value ? 'bg-primary-600 text-white' : 'bg-primary-50 text-ink-900 hover:bg-primary-100'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function TossForm({ match, path, onSaved, onClose }) {
  const [step, setStep] = useState('home');
  const [values, setValues] = useState(() => ({
    home: startingPicks(match, 'home'),
    away: startingPicks(match, 'away'),
    winner: match.toss?.winner ?? null,
    decision: match.toss?.decision ?? null,
  }));
  const [errors, setErrors] = useState({});
  const save = useAction(async (method, body) => {
    await request(method, `${path}/toss`, body);
    await onSaved();
    onClose();
  });

  const fewest = minimumSide(match.rules);
  const most = match.rules.playersPerSide;
  const allErrors = { ...save.error?.fields, ...errors };
  const isLast = step === 'toss';

  function change(name, value) {
    setValues({ ...values, [name]: value });
    setErrors({ ...errors, [name]: undefined });
    save.setError(null);
  }

  function findErrors() {
    const result = tossSchema.safeParse(values);
    const found = result.success ? {} : fieldErrors(result.error);
    for (const side of ['home', 'away']) {
      if (values[side].length < fewest) found[side] = `Pick at least ${fewest}, so every over can be bowled`;
    }
    return found;
  }

  async function next() {
    const found = findErrors();
    if (!isLast) {
      if (found[step]) setErrors({ [step]: found[step] });
      else setStep(STEPS[STEPS.indexOf(step) + 1]);
      return;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(STEPS.find((name) => found[name]) ?? 'toss');
      return;
    }
    await save.run('PUT', values);
  }

  const tabs = [
    { key: 'home', label: match.home.shortName },
    { key: 'away', label: match.away.shortName },
    { key: 'toss', label: 'Toss' },
  ];
  const problem = isLast ? (allErrors.winner ?? allErrors.decision) : allErrors[step];
  // The server can refuse a side while the toss step is showing.
  const elsewhere = isLast && (allErrors.home ?? allErrors.away);

  return (
    <Card aria-label="Toss" className="flex min-h-0 flex-1 flex-col">
      <Tabs label="Toss steps" tone="card" items={tabs} value={step} onChange={setStep} />
      {!isLast && (
        <>
          <div className="mt-2 mb-1 flex items-baseline justify-between gap-3">
            <h2 className="truncate text-lg font-extrabold text-ink-950">{match[step].name}</h2>
            <p role="status" className="shrink-0 text-sm font-semibold text-slate-600 tabular-nums">
              {values[step].length} of {most} picked
            </p>
          </div>
          {match.squads[step].length < fewest && (
            <p className="mb-1 text-sm text-slate-600">
              This squad has {match.squads[step].length} players and needs {fewest}. Add more from the Teams tab.
            </p>
          )}
          <PlayerPicker
            key={step}
            label={`${match[step].name} squad`}
            squad={match.squads[step]}
            picks={values[step]}
            limit={most}
            onChange={(picks) => change(step, picks)}
          />
        </>
      )}
      {isLast && (
        <div className="mt-3 flex-1 space-y-4">
          <Choice
            legend="Who won the toss?"
            options={[
              { value: 'home', label: match.home.name },
              { value: 'away', label: match.away.name },
            ]}
            value={values.winner}
            onChange={(winner) => change('winner', winner)}
          />
          <Choice
            legend="They chose to"
            options={[
              { value: TOSS_DECISION.BAT, label: 'Bat first' },
              { value: TOSS_DECISION.BOWL, label: 'Bowl first' },
            ]}
            value={values.decision}
            onChange={(decision) => change('decision', decision)}
          />
        </div>
      )}
      <div className="mt-2 shrink-0 space-y-2">
        <FormError>{problem || elsewhere || save.error?.message}</FormError>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {isLast && match.toss && (
            <Button
              variant="danger"
              disabled={save.busy}
              onClick={() => window.confirm('Clear the toss and both sides?') && save.run('DELETE')}
              className="max-sm:px-3"
            >
              Clear toss
            </Button>
          )}
          <Button disabled={save.busy} onClick={next} className="ml-auto">
            {save.busy ? 'Saving…' : isLast ? 'Save toss' : 'Next'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
