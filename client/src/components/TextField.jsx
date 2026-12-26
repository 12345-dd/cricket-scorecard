import { useId } from 'react';

export function TextField({ label, error, hint, action, ...input }) {
  const id = useId();
  const note = error ?? hint;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-bold">
          {label}
        </label>
        {action}
      </div>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        className={`mt-1.5 w-full rounded-md border-2 bg-white px-3.5 py-3 text-base text-ink ${error ? 'border-leather' : 'border-ink/25 hover:border-ink/45'}`}
        {...input}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'font-semibold text-leather' : 'text-ink/70'}`}>
          {note}
        </p>
      )}
    </div>
  );
}
