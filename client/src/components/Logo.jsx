import { APP_NAME } from '@cricket/shared';

// Stumps and bails.
export function Logo({ showName = true, onPrimary = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-10 shrink-0">
        <rect width="32" height="32" rx="16" className={onPrimary ? 'fill-white' : 'fill-primary-600'} />
        <path d="M11 12v12M16 12v12M21 12v12" className={onPrimary ? 'stroke-primary-600' : 'stroke-white'} strokeWidth="2.500" strokeLinecap="round" />
        <path d="M10 8.500h5M17 8.500h5" className={onPrimary ? 'stroke-ink-950' : 'stroke-highlight-400'} strokeWidth="2" strokeLinecap="round" />
      </svg>
      {showName && (
        <span className={`text-[17px] font-extrabold tracking-tight whitespace-nowrap ${onPrimary ? 'text-white' : 'text-ink-950'}`}>
          {APP_NAME}
        </span>
      )}
    </span>
  );
}
