const TONES = {
  plate: 'bg-plate text-ink',
  paint: 'bg-paint text-ink',
  leather: 'bg-leather text-plate',
};

// Each character hangs on its own plate and swings in only when it changes.
export function PlateText({ value, tone = 'plate' }) {
  const text = String(value);

  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">{text}</span>
      {[...text].map((char, index) => (
        <span
          key={`${index}-${char}`}
          aria-hidden="true"
          className={`grid h-14 w-9 origin-top place-items-center rounded-xs text-4xl leading-none font-extrabold tabular-nums motion-safe:animate-hang sm:h-20 sm:w-13 sm:text-6xl ${TONES[tone]}`}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
