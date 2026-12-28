import { PagedList } from '../../components/PagedList.jsx';
import { ballLabel, describeBall } from './ball.js';
import { Panel } from './Panel.jsx';

// Every ball of the innings, newest first.
export function FixPanel({ innings, nameOf, onPick, onBack }) {
  const balls = innings.overs
    .flatMap((over) => over.balls.map((ball, index) => ({ ...ball, place: `Over ${over.number}, ball ${index + 1}` })))
    .reverse();

  return (
    <Panel title="Which ball was wrong?" onBack={onBack}>
      <PagedList
        label="Balls, newest first"
        items={balls}
        row={3.25}
        column={18}
        renderItem={(ball) => (
          <li key={ball.id} className="py-0.5">
            <button type="button" onClick={() => onPick(ball)} className="flex h-full w-full items-center gap-3 rounded-lg bg-primary-50 px-2 text-left text-[15px] leading-tight hover:bg-primary-100">
              <span aria-hidden="true" className={`grid h-9 min-w-9 place-items-center rounded-sm px-1 font-extrabold tabular-nums ${ball.wicket ? 'bg-red-600 text-white' : 'bg-ink-950 text-white'}`}>
                {ballLabel(ball)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold text-ink-950">{describeBall(ball)}</span>
                <span className="block truncate text-sm text-zinc-600">
                  {ball.place}, {nameOf(ball.strikerId)}
                </span>
              </span>
            </button>
          </li>
        )}
      />
    </Panel>
  );
}
