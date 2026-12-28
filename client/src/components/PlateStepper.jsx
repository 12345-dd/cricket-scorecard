import { useId } from 'react';

// A number on a scoreboard plate. It can be typed, or changed with the large buttons.
export function PlateStepper({ label, value, onChange, min = 0, max, error }) {
  const id = useId();
  const step = (by) => onChange(Math.min(max, Math.max(min, (Number(value) || 0) + by)));
  const button = 'grid size-11 place-items-center rounded-control bg-primary-50 text-2xl leading-none font-bold text-primary-700 hover:bg-primary-100 disabled:opacity-35';

  return (
    <div className="flex h-full items-center justify-between gap-3">
      <div className="min-w-0 leading-tight">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {error && (
          <p id={`${id}-error`} className="text-xs leading-tight font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => step(-1)} className={button}>
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={(event) => event.target.select()}
          onChange={({ target }) => {
            const digits = target.value.replace(/\D/g, '').slice(0, Math.max(2, String(max).length));
            onChange(digits === '' ? '' : Math.min(max, Number(digits)));
          }}
          onBlur={() => step(0)}
          className="h-11 w-13 rounded-md bg-ink-950 text-center text-2xl font-extrabold text-white tabular-nums"
        />
        <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => step(1)} className={button}>
          +
        </button>
      </div>
    </div>
  );
}
