import { createFixturesSchema, FORMAT, matchDetailsSchema, meetingsText } from '@cricket/shared';
import { DialogForm } from '../../components/DialogForm.jsx';
import { SelectField, TextField } from '../../components/TextField.jsx';
import { request } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { useForm } from '../../lib/useForm.js';

function explain({ type, meetings, leagueMatches }, isFirst) {
  if (type === FORMAT.KNOCKOUT) return 'The first round is drawn at random. Later rounds appear as teams win, on the days kept for them here.';
  if (!isFirst) return 'Adds the league matches that teams still need.';
  const league = leagueMatches === null ? `Every team plays the others ${meetingsText(meetings)}.` : 'Everyone plays as evenly as possible.';
  return type === FORMAT.LEAGUE_PLAYOFFS ? `${league} The playoffs are added when the league is done.` : league;
}

// onSaved runs after each save, and should load the new data.
export function CreateFixturesDialog({ path, tournament, missing, isFirst, onSaved, onClose }) {
  const form = useForm({
    schema: createFixturesSchema,
    initial: {
      startsOn: isFirst ? (tournament.startsOn ?? '') : '',
      startsAt: '18:00',
      minutesApart: '60',
      matchesPerDay: '4',
    },
    toPayload: (values) => ({
      startsOn: values.startsOn || null,
      startsAt: values.startsAt,
      minutesApart: Number(values.minutesApart),
      matchesPerDay: Number(values.matchesPerDay),
    }),
    save: async (plan) => {
      await request('POST', path, plan);
      await onSaved();
      onClose();
    },
  });
  const field = (name) => ({
    value: form.values[name],
    error: form.errors[name],
    onChange: ({ target }) => form.change({ [name]: target.value }),
  });

  return (
    <DialogForm title={tournament.format.type === FORMAT.KNOCKOUT ? 'Make the draw' : isFirst ? 'Create fixtures' : 'Add fixtures'} form={form} submitLabel={`Create ${plural(missing, 'match', 'matches')}`} onClose={onClose}>
      <p className="text-zinc-600">
        {explain(tournament.format, isFirst)} You can change any day or time later.
      </p>
      <div className="grid grid-cols-2 items-start gap-3">
        <TextField label="First day" type="date" hint="Or leave empty for now" {...field('startsOn')} />
        <TextField label="First match at" type="time" {...field('startsAt')} />
        <TextField label="Minutes apart" inputMode="numeric" maxLength={3} {...field('minutesApart')} />
        <TextField label="Matches a day" inputMode="numeric" maxLength={2} {...field('matchesPerDay')} />
      </div>
    </DialogForm>
  );
}

export function EditMatchDialog({ match, path, scorers, onSaved, onClose }) {
  const form = useForm({
    schema: matchDetailsSchema,
    initial: { playsOn: match.playsOn ?? '', startsAt: match.startsAt ?? '', scorerId: match.scorer?.id ?? '' },
    toPayload: (values) => ({
      playsOn: values.playsOn || null,
      startsAt: values.startsAt || null,
      scorerId: values.scorerId || null,
    }),
    save: async (details) => {
      await request('PUT', path, details);
      await onSaved();
      onClose();
    },
  });
  const field = (name) => ({
    value: form.values[name],
    error: form.errors[name],
    onChange: ({ target }) => form.change({ [name]: target.value }),
  });
  const people = [
    { value: '', label: 'No one yet' },
    ...scorers.map(({ id, name, isOrganizer }) => ({ value: id, label: isOrganizer ? `${name} (organizer)` : name })),
  ];

  return (
    <DialogForm title="Day, time and scorer" form={form} submitLabel="Save" onClose={onClose}>
      <div className="grid grid-cols-2 items-start gap-3">
        <TextField label="Day" type="date" {...field('playsOn')} />
        <TextField label="Time" type="time" {...field('startsAt')} />
      </div>
      <SelectField label="Scorer" options={people} hint="Add more people from the Invite tab" {...field('scorerId')} />
    </DialogForm>
  );
}
