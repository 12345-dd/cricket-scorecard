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
  sm: 'h-10 w-7 rounded-sm text-xl',
  md: 'h-11 w-8 rounded-sm text-2xl sm:h-14 sm:w-10 sm:text-4xl',
  score: 'h-8 w-6 rounded-sm text-lg sm:h-10 sm:w-7 sm:text-xl xl:h-14 xl:w-10 xl:text-4xl short:xl:h-11 short:xl:w-8 short:xl:text-2xl',
  board: 'h-15 w-11 rounded-md text-5xl short:h-13 short:w-9.5 short:text-4xl',
  lg: 'h-14 w-10 rounded-md text-4xl sm:h-20 sm:w-14 sm:text-6xl',
};

// The gap in the middle, drawn over the character.
const HINGE = 'relative after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-ink-950/40';

const segmenter = new Intl.Segmenter();
// Splits by visible character, so scripts such as Devanagari stay intact.
export const splitCharacters = (text) => Array.from(segmenter.segment(text), (part) => part.segment);

// Each character hangs on its own plate and swings in only when it changes.
// In a score such as 45/2, the wickets are gold and the slash is a thin line between them.
export function PlateText({ value, tone = 'light', size = 'lg' }) {
  const text = String(value);
  const slash = /^\d+\/\d+$/.test(text) ? text.indexOf('/') : -1;

  return (
    <span className="inline-flex items-center gap-1">
      <span className="sr-only">{text}</span>
      {splitCharacters(text).map((char, index) =>
        index === slash ? (
          <span key="slash" aria-hidden="true" className={`relative grid place-items-center bg-none! shadow-none! ${SIZES[size]} w-3!`}>
            <span className="h-4/5 w-1 rotate-[16deg] rounded-full bg-highlight-400" />
          </span>
        ) : (
        <span
          key={`${index}-${char}`}
          aria-hidden="true"
          className={`grid origin-top place-items-center leading-none font-extrabold tabular-nums motion-safe:animate-hang ${SIZES[size]} ${char === ' ' ? TONES.empty : `${HINGE} ${TONES[slash >= 0 && index > slash ? 'highlight' : tone]}`}`}
        >
          {char}
        </span>
        ),
      )}
    </span>
  );
}
