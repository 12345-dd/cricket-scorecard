import { Check } from 'lucide-react';

// A choice shown as a card with a picture. compact: smaller on phones, and only the label on short ones.
export function PictureChoice({ label, detail, selected, onPick, viewBox = '0 0 120 72', compact = false, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl p-2 text-center leading-tight transition-colors short:gap-1 ${compact ? 'max-sm:gap-1 max-sm:p-1.5 max-sm:short:rounded-xl' : ''} ${
        selected ? 'bg-panel text-white shadow-lg shadow-ink-950/20' : 'bg-primary-50 text-ink-900 ring-1 ring-primary-200 ring-inset hover:bg-primary-100'
      }`}
    >
      {selected && (
        <span className={`absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-highlight-400 text-ink-950 ${compact ? 'max-sm:top-1 max-sm:right-1 max-sm:size-4.5 max-sm:short:hidden' : ''}`}>
          <Check strokeWidth={3} aria-hidden="true" className="size-2/3" />
        </span>
      )}
      <svg viewBox={viewBox} aria-hidden="true" fill="none" stroke="currentColor" className={`max-h-44 min-h-0 w-full flex-1 ${compact ? 'max-sm:short:hidden' : ''} ${selected ? 'text-highlight-400' : 'text-primary-600'}`}>
        {children}
      </svg>
      <span className="shrink-0">
        <span className={`block font-extrabold sm:text-lg ${compact ? 'max-sm:text-sm' : ''}`}>{label}</span>
        <span className={`block text-sm ${compact ? 'max-sm:hidden short:hidden' : ''}`}>{detail}</span>
      </span>
    </button>
  );
}
