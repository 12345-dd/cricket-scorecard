import { PlateStepper } from '../../components/PlateStepper.jsx';
import { SettingRows } from '../../components/SettingRows.jsx';
import { Toggle } from '../../components/Toggle.jsx';

// Builds the rows for the rules. Each part of the form shows some of them.
function rowMakers({ rules, onChange, errors }) {
  return {
    number(name, label, min, max) {
      const error = errors[`rules.${name}`];
      const set = (value) => onChange({ ...rules, [name]: value });
      return {
        key: name,
        error,
        content: <PlateStepper label={label} min={min} max={max} value={rules[name]} error={error} onChange={set} />,
      };
    },
    toggle(name, label, detail) {
      const set = (checked) => onChange({ ...rules, [name]: checked });
      return { key: name, content: <Toggle label={label} detail={detail} checked={rules[name]} onChange={set} /> };
    },
  };
}

const NO_EXTRA = { extraBowlers: 0, extraBowlerOvers: null };

export function FormatRules(props) {
  const { rules, onChange, errors } = props;
  const { number } = rowMakers(props);
  const limited = rules.maxOversPerBowler !== null;
  const setLimited = (checked) =>
    onChange({ ...rules, ...NO_EXTRA, maxOversPerBowler: checked ? Math.ceil(rules.oversPerInnings / 5) || 1 : null });
  // Starts them one over above the others.
  const setExtraBowlers = (extraBowlers) =>
    onChange({
      ...rules,
      extraBowlers,
      extraBowlerOvers: extraBowlers > 0 ? (rules.extraBowlerOvers ?? Math.min(50, rules.maxOversPerBowler + 1)) : null,
    });

  const rows = [
    number('playersPerSide', 'Players a side', 2, 11),
    number('oversPerInnings', 'Overs an innings', 1, 50),
    number('ballsPerOver', 'Balls an over', 4, 8),
    { key: 'limit', content: <Toggle label="Limit overs per bowler" checked={limited} onChange={setLimited} /> },
    limited && number('maxOversPerBowler', 'Overs per bowler', 1, 50),
    limited && {
      key: 'extraBowlers',
      error: errors['rules.extraBowlers'],
      content: <PlateStepper label="Bowlers who can bowl more" max={2} value={rules.extraBowlers} error={errors['rules.extraBowlers']} onChange={setExtraBowlers} />,
    },
    limited && rules.extraBowlers > 0 && number('extraBowlerOvers', 'Overs for them', 1, 50),
  ].filter(Boolean);
  return <SettingRows label="Format" rows={rows} />;
}

export function ExtrasRules(props) {
  const { number, toggle } = rowMakers(props);
  const rows = [
    number('wideRuns', 'Runs for a wide', 0, 5),
    toggle('rebowlWides', 'Bowl wides again', 'Off: a wide uses up a ball'),
    number('noBallRuns', 'Runs for a no-ball', 0, 5),
    toggle('freeHitOnNoBall', 'Free hit after a no-ball'),
    toggle('lastManStands', 'Last man stands', 'The last batter carries on alone'),
    number('wicketPenaltyRuns', 'Runs lost per wicket', 0, 10),
  ];
  return <SettingRows label="Extras" rows={rows} />;
}
