import { suggestShortName } from '@cricket/shared';
import { TextField } from '../../components/TextField.jsx';

// Fills in the short name from the team name until someone types their own.
export function TeamFields({ values, errors, onChange }) {
  const followsName = values.shortName === suggestShortName(values.name);

  return (
    <div className="grid grid-cols-[2fr_1fr] gap-3 sm:gap-5">
      <TextField
        label="Team name"
        value={values.name}
        error={errors.name}
        onChange={({ target }) =>
          onChange({
            name: target.value,
            shortName: followsName ? suggestShortName(target.value) : values.shortName,
          })
        }
      />
      <TextField
        label="Short name"
        value={values.shortName}
        error={errors.shortName}
        maxLength={4}
        autoCapitalize="characters"
        onChange={({ target }) => onChange({ shortName: target.value.toUpperCase() })}
      />
    </div>
  );
}
