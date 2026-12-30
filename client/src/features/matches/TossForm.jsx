import { useEffect, useRef, useState } from 'react';
import { fieldErrors, minimumSide, tossSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { FormError } from '../../components/PageState.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { CoinToss } from './CoinToss.jsx';
import { SquadPicker } from './SquadPicker.jsx';

const SIDES = ['home', 'away'];

// Starts from the side already saved, or the whole squad when there is no choice to make.
function startingPicks({ squads, sides, rules }, side) {
  if (sides[side].length > 0) return sides[side].map(({ id }) => id);
  return squads[side].length <= rules.playersPerSide ? squads[side].map(({ id }) => id) : [];
}

// Two steps: the sides, then the toss. Small screens show one side at a time.
export function TossForm({ match, path, onSaved, onClose }) {
  const wide = useMediaQuery('(min-width: 64rem)');
  // 'home', 'away' or 'toss'. Large screens show both sides for either of the first two.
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

  // Players added from here are picked too, while there is room.
  const known = useRef(match.squads);
  useEffect(() => {
    const before = known.current;
    known.current = match.squads;
    const addedTo = (side) => match.squads[side].map(({ id }) => id).filter((id) => !before[side].some((player) => player.id === id));
    if (SIDES.every((side) => addedTo(side).length === 0)) return;
    setValues((current) => ({
      ...current,
      ...Object.fromEntries(SIDES.map((side) => [side, [...new Set([...current[side], ...addedTo(side)])].slice(0, most)])),
    }));
    setErrors({});
  }, [match.squads, most]);

  function change(changes) {
    setValues((current) => ({ ...current, ...changes }));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(changes).map((name) => [name, undefined])) }));
    save.setError(null);
  }

  function findErrors() {
    const result = tossSchema.safeParse(values);
    const found = result.success ? {} : fieldErrors(result.error);
    for (const side of SIDES) {
      if (values[side].length < fewest) found[side] = `Pick at least ${fewest}, so every over can be bowled`;
    }
    return found;
  }

  async function next() {
    const found = findErrors();
    if (!isLast) {
      const checked = wide ? SIDES : [step];
      const wrong = checked.filter((side) => found[side]);
      if (wrong.length > 0) setErrors(Object.fromEntries(wrong.map((side) => [side, found[side]])));
      else setStep(wide || step === 'away' ? 'toss' : 'away');
      return;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(SIDES.find((side) => found[side]) ?? 'toss');
      return;
    }
    await save.run('PUT', values);
  }

  const tabs = wide
    ? [{ key: 'home', label: 'Pick the sides' }, { key: 'toss', label: 'Toss' }]
    : [{ key: 'home', label: match.home.shortName }, { key: 'away', label: match.away.shortName }, { key: 'toss', label: 'Toss' }];
  const problem = isLast && (allErrors.winner ?? allErrors.decision ?? allErrors.home ?? allErrors.away);

  return (
    <>
      <Tabs label="Toss steps" tone="surface" items={tabs} value={wide && !isLast ? 'home' : step} onChange={setStep} />
      {isLast ? (
        <CoinToss match={match} value={values} onChange={change} />
      ) : (
        <div className="flex min-h-0 flex-1 gap-4">
          {(wide ? SIDES : [step]).map((side) => (
            <SquadPicker
              key={side}
              match={match}
              side={side}
              picks={values[side]}
              fewest={fewest}
              most={most}
              error={allErrors[side]}
              onChange={(picks) => change({ [side]: picks })}
              onSaved={onSaved}
              className="flex"
            />
          ))}
        </div>
      )}
      <FormError>{problem || save.error?.message}</FormError>
      <div className="flex shrink-0 gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        {isLast && match.toss && (
          <Button
            variant="danger"
            disabled={save.busy}
            onClick={async () => {
              if (await confirmToast('Clear the toss and both sides?', { confirmLabel: 'Clear' })) {
                await save.run('DELETE');
                toast.info('Toss and sides cleared');
              }
            }}
            className="max-sm:px-3"
          >
            Clear toss
          </Button>
        )}
        <Button disabled={save.busy} onClick={next} className="ml-auto">
          {save.busy ? 'Saving…' : isLast ? 'Save toss' : 'Next'}
        </Button>
      </div>
    </>
  );
}
