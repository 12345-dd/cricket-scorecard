import { useId } from 'react';

const inputClass = (error) =>
  `block w-full rounded-xl border bg-primary-50/60 text-base text-zinc-900 transition-colors placeholder:text-zinc-500 ${
    error ? 'border-red-500' : 'border-primary-200 hover:border-primary-500'
  }`;

function FieldNote({ id, error, hint }) {
  if (!error && !hint) return null;
  return (
    <p id={id} className={`mt-1 text-sm ${error ? 'font-semibold text-red-700' : 'text-zinc-600'}`}>
      {error ?? hint}
    </p>
  );
}

// icon: shown inside on the left. endSlot: shown inside on the right. labelEnd: shown above on the right.
export function TextField({ label, labelEnd, error, hint, icon: Icon, endSlot, ...input }) {
  const id = useId();

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-zinc-700">
          {label}
        </label>
        {labelEnd}
      </div>
      <div className="relative">
        {Icon && (
          <Icon
            size={19}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-500"
          />
        )}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={`min-h-11 sm:min-h-12 ${inputClass(error)} ${Icon ? 'pl-11' : 'pl-3.5'} ${endSlot ? 'pr-13' : 'pr-3.5'}`}
          {...input}
        />
        {endSlot && <div className="absolute inset-y-0 right-1 flex items-center">{endSlot}</div>}
      </div>
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}

// Grows to fill its container when that is a flex column.
export function TextArea({ label, error, hint, ...input }) {
  const id = useId();

  return (
    <div className="flex flex-1 flex-col">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-zinc-700">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-note`}
        className={`min-h-20 flex-1 resize-none px-3.5 py-2.5 ${inputClass(error)}`}
        {...input}
      />
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}

// options: [{ value, label }]
export function SelectField({ label, error, hint, options, ...input }) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-zinc-700">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={`min-h-11 px-3 sm:min-h-12 ${inputClass(error)}`}
        {...input}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}
