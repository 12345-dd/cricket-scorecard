import { Button } from '../../components/Button.jsx';
import { PlateStepper } from '../../components/PlateStepper.jsx';
import { TextField } from '../../components/TextField.jsx';
import { Toggle } from '../../components/Toggle.jsx';

const MAX_WALLS = 8;

function WallZones({ zones, onChange, errors }) {
  const update = (index, change) =>
    onChange(zones.map((zone, i) => (i === index ? { ...zone, ...change } : zone)));

  function add() {
    const used = zones.map((zone) => Number(zone.id.replace('wall-', '')) || 0);
    onChange([...zones, { id: `wall-${Math.max(0, ...used) + 1}`, label: '', runs: 1 }]);
  }

  return (
    <fieldset className="pt-6">
      <legend className="font-semibold">Wall runs</legend>
      <p className="text-sm text-ink/70">Runs added when the ball hits a wall off the bat.</p>
      {zones.map((zone, index) => (
        <div key={zone.id} className="mt-4 rounded-md border-2 border-ink/15 p-3">
          <TextField
            label="Wall name"
            placeholder="Side wall"
            value={zone.label}
            onChange={({ target }) => update(index, { label: target.value })}
            error={errors[`rules.wallZones.${index}.label`] && 'Name this wall'}
            action={
              <button
                type="button"
                onClick={() => onChange(zones.filter((_, i) => i !== index))}
                className="rounded-xs px-1 text-sm font-semibold text-leather underline underline-offset-4"
              >
                Remove
              </button>
            }
          />
          <PlateStepper label="Runs" min={1} max={6} value={zone.runs} onChange={(runs) => update(index, { runs })} />
        </div>
      ))}
      {zones.length < MAX_WALLS && (
        <Button variant="quiet" onClick={add} className="mt-4">
          Add a wall
        </Button>
      )}
    </fieldset>
  );
}

export function RulesFields({ rules, onChange, errors }) {
  const number = (key, label, min, max) => (
    <PlateStepper
      label={label}
      min={min}
      max={max}
      value={rules[key]}
      onChange={(value) => onChange({ ...rules, [key]: value })}
      error={errors[`rules.${key}`]}
    />
  );
  const toggle = (key, label, detail) => (
    <Toggle
      label={label}
      detail={detail}
      checked={rules[key]}
      onChange={(checked) => onChange({ ...rules, [key]: checked })}
    />
  );
  const limited = rules.maxOversPerBowler !== null;

  return (
    <>
      {number('playersPerSide', 'Players a side', 2, 11)}
      {number('oversPerInnings', 'Overs an innings', 1, 50)}
      {number('ballsPerOver', 'Balls an over', 4, 8)}
      <Toggle
        label="Limit overs per bowler"
        checked={limited}
        onChange={(checked) =>
          onChange({
            ...rules,
            maxOversPerBowler: checked ? Math.ceil(rules.oversPerInnings / 5) || 1 : null,
          })
        }
      />
      {limited && number('maxOversPerBowler', 'Overs per bowler', 1, 50)}
      {number('wideRuns', 'Runs for a wide', 0, 5)}
      {toggle('rebowlWides', 'Bowl wides again', 'Off: a wide uses up a ball')}
      {number('noBallRuns', 'Runs for a no-ball', 0, 5)}
      {toggle('freeHitOnNoBall', 'Free hit after a no-ball')}
      {toggle('lastManStands', 'Last man stands', 'The last batter carries on alone')}
      {number('wicketPenaltyRuns', 'Runs lost per wicket', 0, 10)}
      <WallZones
        zones={rules.wallZones}
        onChange={(wallZones) => onChange({ ...rules, wallZones })}
        errors={errors}
      />
    </>
  );
}
