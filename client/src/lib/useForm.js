import { useState } from 'react';
import { fieldErrors } from '@cricket/shared';
import { useAction } from './useAction.js';

// Squad errors come back as "players" or "players.3.name". Both are shown under the list of players.
function groupErrors(fields) {
  const grouped = {};
  for (const [path, message] of Object.entries(fields)) grouped[path.split('.')[0]] ??= message;
  return grouped;
}

export function useForm({ schema, initial, toPayload, save }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const { run, busy, error } = useAction(save);

  const change = (changes) => {
    setValues((current) => ({ ...current, ...changes }));
    setErrors((current) => ({
      ...current,
      ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])),
    }));
  };

  async function submit(event) {
    event.preventDefault();
    const result = schema.safeParse(toPayload(values));
    if (!result.success) return setErrors(groupErrors(fieldErrors(result.error)));
    setErrors({});
    if (await run(result.data)) setValues(initial);
  }

  const serverErrors = groupErrors(error?.fields ?? {});
  return {
    values,
    change,
    submit,
    busy,
    errors: { ...serverErrors, ...errors },
    formError: Object.keys(serverErrors).length === 0 ? (error?.message ?? '') : '',
  };
}
