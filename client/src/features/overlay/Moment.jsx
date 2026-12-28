import { Crest } from '../../components/Crest.jsx';

function CricketBall({ className }) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none">
      <circle cx="20" cy="20" r="20" className="fill-red-600" />
      <path d="M37 9.500A20 20 0 1 1 5.500 33.800Q28 34 37 9.500Z" className="fill-red-800/60" />
      <path d="M15 1V39M25 1V39" className="stroke-white/85" strokeWidth="2.500" strokeDasharray="2 2" />
    </svg>
  );
}

// Three stumps, knocked out of the ground by the ball.
function Stumps() {
  return (
    <svg viewBox="0 0 200 190" className="absolute bottom-6 left-1/2 h-60 -translate-x-[21rem] overflow-visible" fill="none">
      {[60, 100, 140].map((x, index) => (
        <rect key={x} x={x - 7} y="30" width="14" height="160" rx="7" className={`stump stump-${index + 1} fill-highlight-400`} />
      ))}
      <rect x="54" y="20" width="44" height="9" rx="4.500" className="bail bail-1 fill-highlight-300" />
      <rect x="102" y="20" width="44" height="9" rx="4.500" className="bail bail-2 fill-highlight-300" />
    </svg>
  );
}

const LOOKS = {
  four: 'bg-highlight-400 text-ink-950',
  six: 'bg-highlight-400 text-ink-950',
  milestone: 'bg-panel text-white ring-[6px] ring-highlight-400 ring-inset',
  wicket: 'bg-linear-to-r from-red-800 via-red-600 to-red-800 text-white',
};

// A big moment, which sweeps across the score for a few seconds.
// The word is in the heading font. That font is never used for digits.
export function Moment({ moment: { type, title, side, name, detail }, match }) {
  const isWord = !/\d/.test(title);
  return (
    <div role="status" className="absolute inset-x-0 bottom-0 h-[1080px]">
      {type === 'six' && <CricketBall className="moment-six absolute size-24" />}
      <div className={`moment-sweep on-primary absolute -inset-x-3 -bottom-5 h-[172px] overflow-hidden rounded-full shadow-2xl shadow-ink-950/60 ${LOOKS[type]}`}>
        <span aria-hidden="true" className="moment-beam absolute inset-y-0 left-0 w-60 bg-linear-to-r from-transparent via-white/60 to-transparent" />
        <div className="absolute inset-y-0 left-6 flex w-[560px] items-center gap-5">
          <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-[116px]" />
          <b className="moment-rise line-clamp-2 min-w-0 text-[38px] leading-[1.1] font-extrabold">{name}</b>
        </div>
        <p className={`moment-word absolute inset-0 grid place-items-center text-[118px] leading-none font-black ${isWord ? 'font-display italic' : 'tabular-nums'}`}>{title}</p>
        <p className="moment-rise absolute inset-y-0 right-14 flex w-[500px] items-center justify-end text-right text-[34px] leading-[1.15] font-bold tabular-nums">
          <span className="line-clamp-2">{detail}</span>
        </p>
      </div>
      {type === 'four' && <CricketBall className="moment-four absolute bottom-3 size-20" />}
      {type === 'wicket' && (
        <>
          <Stumps />
          <CricketBall className="moment-strike absolute bottom-20 size-16" />
        </>
      )}
    </div>
  );
}
