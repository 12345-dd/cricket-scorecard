import { Card } from '../../components/Card.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { BallDot } from './BallDot.jsx';

const Score = ({ children, className = 'text-zinc-600' }) => <span className={`shrink-0 text-sm font-bold tabular-nums ${className}`}>{children}</span>;

// Balls hang on a line, like beads. Overs and breaks are bands across it.
function FeedRow({ item }) {
  const { type, place, label, title, text, mark, score } = item;
  if (type === 'over' || type === 'note') {
    const isOver = type === 'over';
    return (
      <li className="flex items-center py-1">
        <div className={`flex h-full min-w-0 flex-1 items-center gap-3 rounded-xl px-3 leading-tight ${isOver ? 'bg-primary-50' : 'on-primary bg-panel text-white'}`}>
          <div className="min-w-0 flex-1">
            <p className={`truncate font-extrabold ${isOver ? 'text-ink-950' : 'text-highlight-400'}`}>{title}</p>
            <p className={`truncate text-sm ${isOver ? 'text-zinc-600' : 'text-zinc-200'}`}>{text}</p>
          </div>
          {score && <b className="shrink-0 text-lg font-extrabold text-ink-950 tabular-nums">{score}</b>}
        </div>
      </li>
    );
  }
  const isWicket = type === 'wicket';
  return (
    <li className="relative flex items-center gap-3 px-1.5 before:absolute before:inset-y-0 before:left-[3.9rem] before:w-0.5 before:bg-primary-100">
      <span className="w-8 shrink-0 text-right text-sm font-bold text-zinc-600 tabular-nums">{place}</span>
      <BallDot label={label} className="relative ring-4 ring-white" />
      <div className="min-w-0 flex-1 leading-tight">
        {!isWicket && <p className="truncate text-sm text-zinc-600">{title}</p>}
        <p title={text} className={`font-bold ${isWicket ? 'line-clamp-3 text-sm leading-tight text-red-700' : 'truncate text-ink-950'}`}>
          {text}
          {mark && <span className="ml-2 rounded-md bg-highlight-300 px-1.5 py-0.5 text-xs text-ink-950">{mark}</span>}
        </p>
      </div>
      <Score>{score}</Score>
    </li>
  );
}

// The match ball by ball, newest first. items: from buildCommentary.
export function FeedCard({ items, className = '' }) {
  return (
    <Card aria-label="Ball by ball" className={`flex min-h-0 min-w-0 flex-col max-sm:px-2 max-sm:py-2 ${className}`}>
      <h2 className="shrink-0 pb-1.5 font-extrabold text-ink-950 max-sm:sr-only">Ball by ball</h2>
      <PagedList label="Ball by ball, newest first" items={items} row={3.75} maxRow={4.25} renderItem={(item) => <FeedRow key={item.key} item={item} />} />
    </Card>
  );
}
