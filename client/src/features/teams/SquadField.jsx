import { parseSquad } from '@cricket/shared';
import { TextArea } from '../../components/TextField.jsx';

export function SquadField({ label = 'Players', value, onChange, error, rows = 3 }) {
  const count = parseSquad(value).length;
  const hint =
    count === 0
      ? 'One name on each line. You can paste a list.'
      : `${count} ${count === 1 ? 'player' : 'players'} listed`;

  return (
    <TextArea
      label={label}
      rows={rows}
      value={value}
      error={error}
      hint={hint}
      onChange={({ target }) => onChange(target.value)}
    />
  );
}
