import { useId } from 'react';

// A number on a scoreboard plate. It can be typed, or changed with the large buttons.
export function PlateStepper({ label, value, onChange, min = 0, max, error }) {
  const id = useId();
  const step = (by) => onChange(Math.min(max, Math.max(min, (Number(value) || 0) + by)));
  const button = 'grid size-11 place-items-center rounded-md border-2 border-ink/25 text-2xl leading-none font-bold hover:border-ink/50 disabled:opacity-35';

  return (
    <div className="border-b border-ink/15 py-3">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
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
              const digits = target.value.replace(/\D/g, '').slice(0, 2);
              onChange(digits === '' ? '' : Math.min(max, Number(digits)));
            }}
            onBlur={() => step(0)}
            className="h-12 w-13 rounded-xs bg-board text-center text-2xl font-extrabold text-plate tabular-nums"
          />
          <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => step(1)} className={button}>
            +
          </button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-leather">
          {error}
        </p>
      )}
    </div>
  );
}
