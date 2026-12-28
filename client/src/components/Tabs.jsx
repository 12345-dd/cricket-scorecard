const TONES = {
  // On the scoreboard panel at the top of a page.
  panel: { bar: 'bg-white/12', active: 'bg-white text-ink-950', idle: 'text-white hover:bg-white/15', count: 'text-highlight-400' },
  // On the page itself, between cards.
  surface: { bar: 'bg-white shadow-card ring-1 ring-ink-950/5', active: 'bg-primary-600 text-white', idle: 'text-ink-900 hover:bg-primary-50', count: 'text-primary-700' },
  // On a white card.
  card: { bar: 'bg-primary-50', active: 'bg-primary-600 text-white', idle: 'text-ink-900 hover:bg-primary-100', count: 'text-primary-700' },
};

// items: [{ key, label, count }]
export function Tabs({ label, items, value, onChange, tone = 'panel', className = '' }) {
  const colours = TONES[tone];
  // Five or more only fit a phone when they sit closer together.
  const isTight = items.length > 4;
  const isFull = items.length > 5;
  return (
    <nav aria-label={label} className={`flex w-fit max-w-full shrink-0 gap-1 rounded-xl p-1 ${isTight ? 'max-sm:gap-0.5' : ''} ${colours.bar} ${className}`}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={() => onChange(item.key)}
            className={`flex min-h-10 min-w-12 items-center justify-center gap-2 rounded-lg px-2.5 text-[15px] font-bold transition-colors sm:px-5 ${isFull ? 'max-sm:min-w-10 max-sm:px-1.25 max-sm:text-[13px]' : isTight ? 'max-sm:px-1.5 max-sm:text-sm' : ''} ${active ? colours.active : colours.idle}`}
          >
            <span className="truncate">{item.label}</span>
            {item.count > 0 && <span className={`text-sm tabular-nums max-sm:hidden ${active ? '' : colours.count}`}>{item.count}</span>}
          </button>
        );
      })}
    </nav>
  );
}
