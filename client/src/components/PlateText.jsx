// Each plate is two halves that meet at a hinge, the lower one a little darker.
const split = 'bg-linear-to-b from-50% to-50% shadow-[0_2px_5px_rgb(0_0_0/0.35)]';
const TONES = {
  light: `${split} from-white to-zinc-200 text-ink-950`,
  ink: `${split} from-ink-900 to-ink-950 text-white`,
  highlight: `${split} from-highlight-300 to-highlight-400 text-ink-950`,
  red: `${split} from-red-600 to-red-700 text-white`,
  // An empty hook, waiting for a plate.
  empty: 'bg-ink-950/45 text-transparent',
};

const SIZES = {
  xs: 'h-8 w-4.5 rounded-sm text-sm',
  sm: 'h-10 w-7 rounded-sm text-xl',
  md: 'h-11 w-8 rounded-sm text-2xl sm:h-14 sm:w-10 sm:text-4xl',
  lg: 'h-14 w-10 rounded-md text-4xl sm:h-20 sm:w-14 sm:text-6xl',
};

// The gap in the middle, drawn over the character.
const HINGE = 'relative after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-ink-950/40';

const segmenter = new Intl.Segmenter();
// Splits by visible character, so scripts such as Devanagari stay intact.
export const splitCharacters = (text) => Array.from(segmenter.segment(text), (part) => part.segment);

// Each character hangs on its own plate and swings in only when it changes.
export function PlateText({ value, tone = 'light', size = 'lg' }) {
  const text = String(value);

  return (
    <span className={`inline-flex items-center ${size === 'xs' ? 'gap-0.5' : 'gap-1'}`}>
      <span className="sr-only">{text}</span>
      {splitCharacters(text).map((char, index) => (
        <span
          key={`${index}-${char}`}
          aria-hidden="true"
          className={`grid origin-top place-items-center leading-none font-extrabold tabular-nums motion-safe:animate-hang ${SIZES[size]} ${char === ' ' ? TONES.empty : `${HINGE} ${TONES[tone]}`}`}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
