import { Stadium } from './Stadium.jsx';

// The scoreboard panel at the top of a page.
// wrap: lets a long title take two lines.
// Children (tabs or counts) sit below the title, or beside it on large screens. aside: a button on the right.
export function Hero({ title, detail, aside, wrap = false, children }) {
  return (
    <header className="on-primary relative isolate flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2.5 overflow-hidden rounded-2xl bg-panel px-4 py-3 text-white shadow-lg shadow-ink-950/20 sm:px-6 sm:py-5 short:py-3">
      <Stadium />
      <div className="min-w-0 flex-1">
        <h1 title={title} className={`font-display text-2xl leading-tight font-black sm:text-3xl ${wrap ? 'line-clamp-2' : 'truncate'}`}>
          {title}
        </h1>
        {detail && <p className="truncate text-sm text-zinc-200 sm:text-base">{detail}</p>}
      </div>
      {aside && <div className="shrink-0 xl:order-last">{aside}</div>}
      {children && <div className="min-w-0 basis-full empty:hidden xl:basis-auto">{children}</div>}
    </header>
  );
}
