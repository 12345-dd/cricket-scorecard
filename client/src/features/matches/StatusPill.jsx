import { MATCH_STATUS } from '@cricket/shared';

const { TOSS, LIVE, COMPLETED } = MATCH_STATUS;
const LABELS = { [TOSS]: 'Ready to start', [LIVE]: 'Live', [COMPLETED]: 'Finished' };
const COLOURS = {
  [TOSS]: 'bg-highlight-300 text-ink-950',
  [LIVE]: 'bg-red-600 text-white',
  [COMPLETED]: 'bg-primary-100 text-primary-800',
};

// Where the match has got to. Before the toss, it says who scores, unless that is not known here.
export function StatusPill({ match: { status, scorer }, userId }) {
  const label = LABELS[status] ?? (scorer === undefined ? 'Coming up' : !scorer ? 'No scorer' : scorer.id === userId ? 'You score' : scorer.name);
  return (
    <span className={`flex min-w-0 shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs leading-5 font-bold ${COLOURS[status] ?? 'bg-zinc-100 text-zinc-700'}`}>
      {status === LIVE && <span aria-hidden="true" className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />}
      <span className="max-w-32 truncate">{label}</span>
    </span>
  );
}
