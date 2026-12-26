import { useState } from 'react';
import { fieldErrors } from '@cricket/shared';
import { TextField } from '../../components/TextField.jsx';

// fields: [{ name, label, ...input props }]
export function AuthForm({ fields, schema, submitLabel, busyLabel, onSubmit, onValuesChange }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ''])));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function showErrors(form, found) {
    setErrors(found);
    const first = fields.find((field) => found[field.name]);
    if (first) form.elements[first.name].focus();
  }

  function change({ target }) {
    const next = { ...values, [target.name]: target.value };
    setValues(next);
    setErrors({ ...errors, [target.name]: undefined });
    onValuesChange?.(next);
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError('');

    const result = schema.safeParse(values);
    if (!result.success) return showErrors(form, fieldErrors(result.error));

    setErrors({});
    setBusy(true);
    try {
      await onSubmit(result.data);
    } catch (error) {
      setBusy(false);
      if (Object.keys(error.fields ?? {}).length > 0) showErrors(form, error.fields);
      else setFormError(error.message);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="mt-8 space-y-5">
      {fields.map(({ type, ...field }) => {
        const isPassword = type === 'password';
        return (
          <TextField
            key={field.name}
            {...field}
            type={isPassword && showPassword ? 'text' : type}
            value={values[field.name]}
            onChange={change}
            error={errors[field.name]}
            action={
              isPassword && (
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                  className="rounded-xs px-1 text-sm font-semibold text-board underline underline-offset-4"
                >
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              )
            }
          />
        );
      })}
      <p role="alert" className="font-semibold text-leather empty:hidden">
        {formError}
      </p>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-board px-5 py-3.5 text-base font-bold text-plate hover:bg-board-deep disabled:opacity-70"
      >
        {busy ? busyLabel : submitLabel}
      </button>
    </form>
  );
}
