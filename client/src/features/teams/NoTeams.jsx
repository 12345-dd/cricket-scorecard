import { Plus, Send } from 'lucide-react';
import { Button } from '../../components/Button.jsx';
import { SHIELD } from '../../components/Crest.jsx';
import { Stage } from '../../components/Stage.jsx';

// An empty place for a team's shield.
function EmptyShield({ className, children }) {
  return (
    <svg viewBox="0 0 40 46.5" aria-hidden="true" fill="none" className={`aspect-[40/46.5] ${className}`}>
      <path d={SHIELD} strokeWidth="1.25" strokeDasharray="3 2.4" strokeLinecap="round" className="fill-white/8 stroke-current" />
      {children}
    </svg>
  );
}

// Before the first team. onAdd and onInvite are for the organizer only.
export function NoTeams({ onAdd, onInvite }) {
  return (
    <Stage as="section" aria-label="No teams yet" className="flex-1 gap-5 px-5 py-4 short:gap-3">
      <div className="flex items-end text-white/55">
        <EmptyShield className="-mr-3 h-20 -rotate-8 sm:h-28 short:h-14" />
        <EmptyShield className="z-10 h-28 text-highlight-400 sm:h-38 short:h-18">
          <path d="M20 15v14M13 22h14" strokeWidth="2.5" strokeLinecap="round" className="stroke-current" />
        </EmptyShield>
        <EmptyShield className="-ml-3 h-20 rotate-8 sm:h-28 short:h-14" />
      </div>
      <div>
        <h2 className="font-display text-3xl leading-tight font-black sm:text-4xl short:text-2xl">Who’s playing?</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-zinc-200">
          {onAdd ? 'Add the teams yourself, or send captains a link and they enter their own.' : 'The teams appear here as soon as the organizer adds them.'}
        </p>
      </div>
      {onAdd && (
        <div className="flex w-full max-w-sm justify-center gap-2 *:flex-auto *:px-2.5 *:whitespace-nowrap">
          <Button variant="accent" onClick={onAdd}>
            <Plus size={18} aria-hidden="true" />
            Add a team
          </Button>
          <Button variant="glass" onClick={onInvite}>
            <Send size={17} aria-hidden="true" />
            Invite captains
          </Button>
        </div>
      )}
    </Stage>
  );
}
