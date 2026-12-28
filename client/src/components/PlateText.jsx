const TONES = {
  light: 'bg-white text-ink-950 ring-1 ring-primary-200 ring-inset',
  ink: 'bg-ink-950 text-white',
  highlight: 'bg-highlight-400 text-ink-950',
  red: 'bg-red-600 text-white',
  // An empty hook, waiting for a plate.
  empty: 'bg-ink-950/45 text-transparent',
};

const SIZES = {
  sm: 'h-10 w-7 rounded-sm text-xl',
  md: 'h-11 w-8 rounded-sm text-2xl sm:h-14 sm:w-10 sm:text-4xl',
  score: 'h-8 w-6 rounded-sm text-lg sm:h-10 sm:w-7 sm:text-xl xl:h-14 xl:w-10 xl:text-4xl short:xl:h-11 short:xl:w-8 short:xl:text-2xl',
  lg: 'h-14 w-10 rounded-md text-4xl sm:h-20 sm:w-14 sm:text-6xl',
};

const segmenter = new Intl.Segmenter();
// Splits by visible character, so scripts such as Devanagari stay intact.
export const splitCharacters = (text) => Array.from(segmenter.segment(text), (part) => part.segment);

// Each character hangs on its own plate and swings in only when it changes.
export function PlateText({ value, tone = 'light', size = 'lg' }) {
  const text = String(value);

  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">{text}</span>
      {splitCharacters(text).map((char, index) => (
        <span
          key={`${index}-${char}`}
          aria-hidden="true"
          className={`grid origin-top place-items-center leading-none font-extrabold tabular-nums motion-safe:animate-hang ${SIZES[size]} ${TONES[char === ' ' ? 'empty' : tone]}`}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
