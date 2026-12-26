// Sections of a page, for use inside a Hero. items: [{ key, label, count }]
export function Tabs({ label, items, value, onChange, className = '' }) {
  return (
    <nav aria-label={label} className={`flex w-fit gap-1 rounded-xl bg-white/12 p-1 ${className}`}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={() => onChange(item.key)}
            className={`flex min-h-10 items-center gap-2 rounded-lg px-4 text-[15px] font-bold transition-colors sm:px-5 ${active ? 'bg-white text-ink-950' : 'text-white hover:bg-white/15'}`}
          >
            {item.label}
            {item.count > 0 && <span className={`text-sm tabular-nums ${active ? '' : 'text-highlight-400'}`}>{item.count}</span>}
          </button>
        );
      })}
    </nav>
  );
}
