import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { fieldErrors } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { FormError } from '../../components/PageState.jsx';
import { TextField } from '../../components/TextField.jsx';

// fields: [{ name, label, icon, ...input props }]
export function AuthForm({ fields, schema, submitLabel, busyLabel, onSubmit, onValuesChange }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ''])));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const EyeIcon = showPassword ? EyeOff : Eye;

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
    <form noValidate onSubmit={submit} className="space-y-2.5 sm:space-y-4 lg:space-y-3">
      {fields.map(({ type, ...field }) => (
        <TextField
          key={field.name}
          {...field}
          type={type === 'password' && showPassword ? 'text' : type}
          value={values[field.name]}
          onChange={change}
          error={errors[field.name]}
          endSlot={
            type === 'password' && (
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="grid size-10 place-items-center rounded-full text-slate-500 hover:text-slate-800"
              >
                <EyeIcon size={20} aria-hidden="true" />
              </button>
            )
          }
        />
      ))}
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={busy} className="mt-1.5 w-full sm:min-h-12">
        {busy ? busyLabel : submitLabel}
      </Button>
    </form>
  );
}
