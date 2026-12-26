import { useId } from 'react';

export function Toggle({ label, detail, checked, onChange }) {
  const id = useId();
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-ink/15 py-3.5">
      <span>
        <span className="block font-semibold">{label}</span>
        {detail && (
          <span id={id} className="text-sm text-ink/70">
            {detail}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-describedby={detail ? id : undefined}
        onChange={(event) => onChange(event.target.checked)}
        className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-md bg-ink/30 before:absolute before:top-1 before:left-1 before:h-6 before:w-6 before:rounded-xs before:bg-white checked:bg-board checked:before:translate-x-6 checked:before:bg-paint motion-safe:before:transition-transform"
      />
    </label>
  );
}
