const TONES = {
  plate: 'bg-plate text-ink',
  paint: 'bg-paint text-ink',
  leather: 'bg-leather text-plate',
  // An empty hook, waiting for a plate.
  empty: 'bg-board-deep text-transparent',
};

const SIZES = {
  md: 'h-11 w-7 text-2xl sm:h-14 sm:w-10 sm:text-4xl',
  lg: 'h-14 w-9 text-4xl sm:h-20 sm:w-13 sm:text-6xl',
};

const segmenter = new Intl.Segmenter();
// Splits by visible character, so scripts such as Devanagari stay intact.
export const splitCharacters = (text) => Array.from(segmenter.segment(text), (part) => part.segment);

// Each character hangs on its own plate and swings in only when it changes.
export function PlateText({ value, tone = 'plate', size = 'lg' }) {
  const text = String(value);

  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">{text}</span>
      {splitCharacters(text).map((char, index) => (
        <span
          key={`${index}-${char}`}
          aria-hidden="true"
          className={`grid origin-top place-items-center rounded-xs leading-none font-extrabold tabular-nums motion-safe:animate-hang ${SIZES[size]} ${TONES[char === ' ' ? 'empty' : tone]}`}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
