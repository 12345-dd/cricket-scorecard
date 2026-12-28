import { ArrowLeft } from 'lucide-react';
import { Card } from '../../components/Card.jsx';

// Everything the scorer chooses from appears in this one place, under the scoreboard.
export function Panel({ title, detail, onBack, action, children }) {
  return (
    <Card aria-label={title} className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3">
      <div className="flex min-h-11 shrink-0 items-center gap-3">
        {onBack && (
          <button type="button" aria-label="Back" onClick={onBack} className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-50 text-ink-900 hover:bg-primary-100">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-lg font-extrabold text-ink-950">{title}</h2>
          {detail && <p className="text-sm text-zinc-600">{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

const TILE = 'min-w-0 rounded-xl px-3 py-1 text-[15px] leading-tight font-bold break-words transition-colors disabled:opacity-35 sm:text-lg';

export function Tile({ active = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`${TILE} ${active ? 'bg-primary-600 text-white' : 'bg-primary-50 text-ink-900 enabled:hover:bg-primary-100'} ${className}`}
      {...props}
    />
  );
}

// Large buttons that share the space evenly. options: [{ key, label, onClick, disabled }]
export function TileGrid({ options }) {
  return (
    <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 sm:gap-3">
      {options.map(({ key, label, ...button }) => (
        <Tile key={key} {...button}>
          {label}
        </Tile>
      ))}
    </div>
  );
}
