import { useState } from 'react';
import { canBeOut, DISMISSAL, PLAYER_ROLE, WICKET_END } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { DISMISSAL_LABELS } from './ball.js';
import { Panel, Tile, TileGrid } from './Panel.jsx';
import { PlayerPanel } from './PlayerPanel.jsx';

const { CAUGHT, STUMPED, RUN_OUT, OBSTRUCTING_FIELD } = DISMISSAL;
const EITHER_BATTER = [RUN_OUT, OBSTRUCTING_FIELD];
const FIELDER_QUESTIONS = { [CAUGHT]: 'Who caught it?', [STUMPED]: 'Who stumped them?', [RUN_OUT]: 'Who ran them out?' };

const keepersFirst = (fielders) => fielders.toSorted((a, b) => (b.role === PLAYER_ROLE.KEEPER) - (a.role === PLAYER_ROLE.KEEPER));

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="min-h-0">
      <legend className="mb-1 text-sm font-semibold text-zinc-700">{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map((option) => (
          <Tile key={option.value} active={option.value === value} aria-pressed={option.value === value} disabled={option.disabled} onClick={() => onChange(option.value)} className="min-h-11 lg:min-h-14">
            {option.label}
          </Tile>
        ))}
      </div>
    </fieldset>
  );
}

// onOut({ wicket, runs }). batters: [{ id, name }] who are in. fielders: [{ id, name }]
export function WicketPanel({ mode, innings, batters, fielders, onOut, onBack }) {
  const [kind, setKind] = useState(null);
  const [details, setDetails] = useState({ playerOutId: innings.strikerId, end: WICKET_END.STRIKER, runs: 0 });
  const [asking, setAsking] = useState(false);
  const { runs, ...either } = details;

  function finish(chosen, fielderId) {
    onOut({
      wicket: { kind: chosen, ...(EITHER_BATTER.includes(chosen) && either), ...(fielderId && { fielderId }) },
      runs: EITHER_BATTER.includes(chosen) ? runs : 0,
    });
  }

  if (!kind) {
    return (
      <Panel title="How were they out?" onBack={onBack}>
        <TileGrid
          options={Object.entries(DISMISSAL_LABELS).map(([key, label]) => ({
            key,
            label,
            disabled: !canBeOut(key, { kind: mode.kind, freeHit: innings.freeHit }),
            onClick: () => {
              if (!FIELDER_QUESTIONS[key] && !EITHER_BATTER.includes(key)) finish(key);
              else {
                setKind(key);
                setAsking(!EITHER_BATTER.includes(key));
              }
            },
          }))}
        />
      </Panel>
    );
  }

  if (asking) {
    return (
      <PlayerPanel
        title={FIELDER_QUESTIONS[kind]}
        players={(kind === STUMPED ? keepersFirst(fielders) : fielders).map((fielder) => ({ ...fielder, note: fielder.id === innings.bowlerId ? 'Bowling' : null }))}
        onPick={(fielderId) => finish(kind, fielderId)}
        onBack={() => (EITHER_BATTER.includes(kind) ? setAsking(false) : setKind(null))}
        action={<Button variant="secondary" className="shrink-0 px-3.5" onClick={() => finish(kind)}>Not sure</Button>}
      />
    );
  }

  const change = (name) => (value) => setDetails({ ...details, [name]: value });
  return (
    <Panel
      title={DISMISSAL_LABELS[kind]}
      onBack={() => setKind(null)}
      action={
        <Button onClick={() => (kind === RUN_OUT ? setAsking(true) : finish(kind))} className="shrink-0">
          {kind === RUN_OUT ? 'Next' : 'Record'}
        </Button>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2 lg:gap-4">
        <Choice label="Who is out?" value={details.playerOutId} onChange={change('playerOutId')} options={batters.map(({ id, name }) => ({ value: id, label: name }))} />
        <Choice
          label="At which end?"
          value={details.end}
          onChange={change('end')}
          options={[{ value: WICKET_END.STRIKER, label: 'Keeper’s end' }, { value: WICKET_END.BOWLER, label: 'Bowler’s end' }]}
        />
        <Choice
          label="Runs completed first"
          value={details.runs}
          onChange={change('runs')}
          options={[0, 1, 2, 3].map((number) => ({ value: number, label: number, disabled: innings.lastManStanding && number % 2 === 1 }))}
        />
      </div>
    </Panel>
  );
}
