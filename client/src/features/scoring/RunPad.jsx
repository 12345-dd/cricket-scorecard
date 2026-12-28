import { Ellipsis, Undo2 } from 'lucide-react';
import { DELIVERY_KIND, RUNS_FROM } from '@cricket/shared';
import { Card } from '../../components/Card.jsx';
import { isKeyAllowed, RUN_KEYS, toggleKind, toggleRunsFrom } from './ball.js';
import { Panel } from './Panel.jsx';

const { WIDE, NO_BALL } = DELIVERY_KIND;
const { BYE, LEG_BYE, BAT } = RUNS_FROM;

function promptFor(mode, wall, innings) {
  if (mode.kind === WIDE) return 'Wide. Runs they ran as well?';
  const start = mode.kind === NO_BALL ? 'No-ball. ' : '';
  if (wall) return `${start}${wall.label}, ${wall.runs}. Runs they ran as well?`;
  if (mode.runsFrom === BYE) return `${start}How many byes?`;
  if (mode.runsFrom === LEG_BYE) return `${start}How many leg byes?`;
  if (start) return `${start}Runs off the bat?`;
  if (innings.freeHit) return 'Free hit. Runs off the bat?';
  return innings.lastManStanding ? 'Last man: even runs only' : 'Runs off the bat';
}

function ModeKey({ active, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`min-h-11 min-w-0 rounded-control px-0.5 text-[13px] leading-tight font-bold transition-colors disabled:opacity-35 sm:text-base ${active ? 'bg-highlight-400 text-ink-950' : 'bg-white text-ink-900 ring-1 ring-primary-200 ring-inset enabled:hover:bg-primary-50'}`}
      {...props}
    >
      {children}
    </button>
  );
}

// The first row says what kind of ball it was, and a run key then records it.
export function RunPad({ mode, onMode, innings, rules, onRun, onWall, footer, title, detail, onBack }) {
  const wall = rules.wallZones.find(({ id }) => id === mode.wallZoneId);
  const special = mode.kind !== DELIVERY_KIND.LEGAL || mode.runsFrom !== BAT || wall || innings.freeHit;
  const Frame = title ? Panel : Card;

  return (
    <Frame {...(title ? { title, detail, onBack } : { 'aria-label': 'Record a ball' })} className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3">
      <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-1.5 sm:gap-2">
        <ModeKey active={mode.kind === WIDE} onClick={() => onMode(toggleKind(mode, WIDE))}>Wide</ModeKey>
        <ModeKey active={mode.kind === NO_BALL} onClick={() => onMode(toggleKind(mode, NO_BALL))}>No-ball</ModeKey>
        <ModeKey active={mode.runsFrom === BYE} onClick={() => onMode(toggleRunsFrom(mode, BYE))}>Bye</ModeKey>
        <ModeKey active={mode.runsFrom === LEG_BYE} onClick={() => onMode(toggleRunsFrom(mode, LEG_BYE))}>Leg bye</ModeKey>
        {rules.wallZones.length > 0 && <ModeKey active={Boolean(wall)} onClick={onWall}>Wall</ModeKey>}
      </div>
      <p role="status" className={`shrink-0 truncate rounded-md text-center text-sm font-bold sm:text-base ${special ? 'bg-highlight-300 py-0.5 text-ink-950' : 'text-zinc-600'}`}>
        {promptFor(mode, wall, innings)}
      </p>
      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-1.5 sm:gap-3">
        {RUN_KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            disabled={!isKeyAllowed(key, mode, innings)}
            onClick={() => onRun(key)}
            className={`min-h-11 min-w-0 rounded-xl leading-none font-extrabold tabular-nums transition-colors disabled:opacity-30 ${key.label.length > 1 ? 'text-lg sm:text-2xl' : 'text-3xl sm:text-4xl'} ${key.boundary ? 'bg-primary-600 text-highlight-400 enabled:hover:bg-primary-700' : 'bg-primary-100 text-ink-950 enabled:hover:bg-primary-200'}`}
          >
            {key.label}
          </button>
        ))}
      </div>
      {footer}
    </Frame>
  );
}

export function PadFooter({ onUndo, onWicket, onMore }) {
  const key = 'flex min-h-12 items-center justify-center gap-2 rounded-xl font-bold transition-colors disabled:opacity-35 lg:min-h-14 lg:text-lg';
  const plain = 'bg-white text-ink-900 ring-1 ring-primary-200 ring-inset enabled:hover:bg-primary-50';
  return (
    <div className="grid shrink-0 grid-cols-[1fr_1.4fr_1fr] gap-1.5 sm:gap-3">
      <button type="button" disabled={!onUndo} onClick={onUndo} className={`${key} ${plain}`}>
        <Undo2 size={19} aria-hidden="true" />
        Undo
      </button>
      <button type="button" onClick={onWicket} className={`${key} bg-red-600 text-white hover:bg-red-700`}>
        Wicket
      </button>
      <button type="button" onClick={onMore} className={`${key} ${plain}`}>
        <Ellipsis size={19} aria-hidden="true" />
        More
      </button>
    </div>
  );
}
