import { useId } from 'react';

export function Toggle({ label, detail, checked, onChange }) {
  const id = useId();
  return (
    <label className="flex cursor-pointer items-center h-full justify-between gap-4">
      <span className="leading-tight">
        <span className="block font-semibold">{label}</span>
        {detail && (
          <span id={id} className="text-sm text-slate-600">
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
        className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-400 before:absolute before:top-1 before:left-1 before:size-6 before:rounded-full before:bg-white checked:bg-primary-600 checked:before:translate-x-6 checked:before:bg-highlight-400 motion-safe:before:transition-transform"
      />
    </label>
  );
}
