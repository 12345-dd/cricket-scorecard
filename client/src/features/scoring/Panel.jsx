import { ArrowLeft } from 'lucide-react';
import { Card } from '../../components/Card.jsx';

// A three-part bar, for choosing the first two batters and the bowler.
function Steps({ step }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="text-sm font-bold whitespace-nowrap text-zinc-600 max-xl:sr-only">Step {step} of 3</span>
      {[1, 2, 3].map((number) => (
        <span key={number} aria-hidden="true" className={`h-2 w-5 rounded-full sm:w-8 ${number <= step ? 'bg-highlight-400' : 'bg-primary-100'}`} />
      ))}
    </div>
  );
}

// Everything the scorer chooses from appears in this one place, under the scoreboard.
export function Panel({ title, detail, step, onBack, action, children }) {
  return (
    <Card aria-label={title} className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3">
      <div className="flex min-h-11 shrink-0 items-center gap-3">
        {onBack && (
          <button type="button" aria-label="Back" onClick={onBack} className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-50 text-ink-900 hover:bg-primary-100">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-lg leading-tight font-extrabold text-ink-950 lg:font-display lg:text-xl lg:font-black xl:text-2xl">{title}</h2>
          {detail && <p className="text-sm text-zinc-600 max-sm:short:line-clamp-1">{detail}</p>}
        </div>
        {step && <Steps step={step} />}
        {action}
      </div>
      {children}
    </Card>
  );
}

const TILE = 'min-w-0 rounded-2xl px-3 py-1 text-[15px] leading-tight font-bold break-words transition disabled:opacity-35 motion-safe:enabled:active:scale-[0.98] sm:text-lg';

export function Tile({ active = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`${TILE} ${active ? 'bg-primary-600 text-white' : 'bg-linear-to-br from-primary-50 to-primary-100/70 text-ink-900 ring-1 ring-primary-200/70 ring-inset enabled:hover:ring-2 enabled:hover:ring-primary-500'} ${className}`}
      {...props}
    />
  );
}

// Large buttons that share the space evenly. options: [{ key, label, icon, onClick, disabled, isWide }]
export function TileGrid({ options }) {
  return (
    <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 sm:gap-3">
      {options.map(({ key, label, icon: Icon, isWide, ...button }) => (
        <Tile key={key} {...button} className={`flex items-center gap-3 text-left sm:flex-col sm:justify-center sm:text-center short:flex-row ${isWide ? 'col-span-2 max-sm:justify-center' : ''}`}>
          {Icon && (
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-primary-600 shadow-card sm:size-12">
              <Icon className="size-5 sm:size-6" aria-hidden="true" />
            </span>
          )}
          <span className={`min-w-0 ${Icon ? '' : 'w-full text-center'}`}>{label}</span>
        </Tile>
      ))}
    </div>
  );
}
