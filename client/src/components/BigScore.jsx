// ball: the wickets' ball. Its number is sized to leave room for ten.
const SIZES = {
  sm: { runs: 'text-4xl xl:text-5xl short:xl:text-4xl', ball: 'size-7 text-sm xl:size-9 xl:text-lg short:xl:size-7 short:xl:text-sm' },
  md: { runs: 'text-5xl sm:text-6xl', ball: 'size-9 text-lg sm:size-11 sm:text-xl' },
  lg: { runs: 'text-6xl xl:text-8xl short:xl:text-7xl', ball: 'size-11 text-xl xl:size-14 xl:text-2xl short:xl:size-12 short:xl:text-xl' },
};

// A score such as 45/2, for dark panels: the runs in floodlight, and the wickets on a cricket ball.
// Each number pops when it changes.
export function BigScore({ runs, wickets, size = 'lg' }) {
  const look = SIZES[size];
  return (
    <span className="inline-flex shrink-0 items-center gap-2 leading-none font-extrabold tabular-nums">
      <span className="sr-only">{`${runs}/${wickets}`}</span>
      <span key={`runs-${runs}`} aria-hidden="true" className={`tracking-tight text-white [text-shadow:0_0_1.5rem_color-mix(in_oklab,var(--highlight-400)_65%,transparent)] motion-safe:animate-pop ${look.runs}`}>
        {runs}
      </span>
      <span key={`wickets-${wickets}`} aria-hidden="true" title="Wickets" className={`relative grid shrink-0 place-items-center text-white motion-safe:animate-pop ${look.ball}`}>
        <svg viewBox="0 0 40 40" className="absolute inset-0 size-full" fill="none">
          <circle cx="20" cy="20" r="20" className="fill-red-600" />
          {/* A little shadow, so it looks round. */}
          <path d="M37 9.500A20 20 0 1 1 5.500 33.800Q28 34 37 9.500Z" className="fill-red-800/60" />
          {/* The raised seam: a line of stitches on each side of the number. */}
          <path d="M8 4.500V35.500M32 4.500V35.500" className="stroke-white/85" strokeWidth="3.500" strokeDasharray="1.400 2" />
        </svg>
        <span className="relative tracking-tighter">{wickets}</span>
      </span>
    </span>
  );
}
