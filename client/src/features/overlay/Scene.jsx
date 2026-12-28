import { DISMISSAL } from '@cricket/shared';
import { teamLook } from '../../lib/teamLook.js';

const BARE_STUMPS = new Set([DISMISSAL.BOWLED, DISMISSAL.STUMPED, DISMISSAL.HIT_WICKET, DISMISSAL.RUN_OUT]);
const SPARKS = Array.from({ length: 14 }, (_, index) => index);
const PIECES = Array.from({ length: 44 }, (_, index) => index);

function CricketBall({ className }) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none">
      <circle cx="20" cy="20" r="20" className="fill-red-600" />
      <path d="M37 9.500A20 20 0 1 1 5.500 33.800Q28 34 37 9.500Z" className="fill-red-800/60" />
      <path d="M15 1V39M25 1V39" className="stroke-white/85" strokeWidth="2.500" strokeDasharray="2 2" />
    </svg>
  );
}

// Light bursting out from a point. className places it and sets when it starts.
function Sparks({ className }) {
  return (
    <span className={`absolute size-0 ${className}`}>
      {SPARKS.map((index) => (
        <i key={index} className="spark absolute -left-1 h-14 w-2 rounded-full bg-highlight-300" style={{ '--angle': `${(index * 360) / SPARKS.length}deg`, '--reach': `${index % 2 ? -210 : -130}px` }} />
      ))}
    </span>
  );
}

// Paper falling over the picture, in gold, white and the team's colour. The spread looks random, but is always the same.
function Confetti({ colour }) {
  const colours = ['var(--highlight-400)', 'white', colour];
  return PIECES.map((index) => (
    <i
      key={index}
      className="confetti absolute top-0 h-7 w-3.5 rounded-sm"
      style={{
        left: `${(index * 37) % 100}%`,
        backgroundColor: colours[index % colours.length],
        animationDelay: `${300 + ((index * 53) % 900)}ms`,
        '--drift': `${((index * 71) % 240) - 120}px`,
        '--turn': `${(index % 2 ? 1 : -1) * (500 + ((index * 97) % 500))}deg`,
      }}
    />
  ));
}

// Three stumps, knocked out of the ground by the ball.
function Stumps() {
  return (
    <>
      <svg viewBox="0 0 200 190" className="absolute bottom-6 left-1/2 h-60 -translate-x-[21rem] overflow-visible" fill="none">
        {[60, 100, 140].map((x, index) => (
          <rect key={x} x={x - 7} y="30" width="14" height="160" rx="7" className={`stump stump-${index + 1} fill-highlight-400`} />
        ))}
        <rect x="54" y="20" width="44" height="9" rx="4.500" className="bail bail-1 fill-highlight-300" />
        <rect x="102" y="20" width="44" height="9" rx="4.500" className="bail bail-2 fill-highlight-300" />
      </svg>
      <Sparks className="sparks-stumps bottom-32 left-[640px]" />
      <CricketBall className="moment-strike absolute bottom-20 size-16" />
    </>
  );
}

const Glove = ({ className }) => (
  <g className={className}>
    <path d="M8 62Q4 30 14 28T26 54V14Q26 6 34 6T42 14V8Q42 0 50 0T58 8V14Q58 7 66 7T74 15V24Q74 18 81 18T88 26V84Q88 120 56 120H46Q18 120 8 62Z" className="fill-highlight-400 stroke-ink-950" strokeWidth="5" strokeLinejoin="round" />
    <path d="M42 16V50M58 16V50M74 26V52" className="stroke-ink-950" strokeWidth="4" strokeLinecap="round" />
    <path d="M30 122H74V150H30Z" className="fill-white stroke-ink-950" strokeWidth="5" strokeLinejoin="round" />
  </g>
);

// The ball drops out of the sky into a pair of gloves.
function Catch() {
  return (
    <div className="prop absolute bottom-24 left-1/2 h-60 w-80 -translate-x-1/2">
      <svg viewBox="0 0 200 150" className="absolute inset-0 size-full overflow-visible" fill="none">
        <g transform="translate(6 0)">
          <Glove className="glove-left" />
        </g>
        <g transform="translate(194 0) scale(-1 1)">
          <Glove className="glove-right" />
        </g>
      </svg>
      <CricketBall className="catch-ball absolute top-14 left-[124px] size-[72px]" />
    </div>
  );
}

// The umpire, in a white coat and hat, raises an arm.
function Umpire() {
  return (
    <svg viewBox="0 0 240 300" className="prop absolute bottom-20 left-1/2 h-[430px] -translate-x-1/2 overflow-visible" fill="none">
      <g className="umpire-arm">
        <path d="M150 158V52" className="stroke-ink-950" strokeWidth="42" strokeLinecap="round" />
        <path d="M150 158V52" className="stroke-white" strokeWidth="32" strokeLinecap="round" />
        <path d="M145 34V12Q145 7 150 7T155 12V26Q166 26 166 37V48Q166 56 158 56H142Q134 56 134 48V42Q134 34 145 34Z" className="fill-amber-700 stroke-ink-950" strokeWidth="4" strokeLinejoin="round" />
      </g>
      <path d="M44 300V172Q44 138 78 138H134Q168 138 168 172V300Z" className="fill-white stroke-ink-950" strokeWidth="5" />
      <path d="M88 138L106 176L124 138" className="fill-primary-800 stroke-ink-950" strokeWidth="5" strokeLinejoin="round" />
      <path d="M106 176V300M66 190V300" className="stroke-zinc-400" strokeWidth="4" />
      <path d="M76 96H136V112Q136 144 106 144T76 112Z" className="fill-amber-700 stroke-ink-950" strokeWidth="5" />
      <path d="M78 92V72Q78 58 92 58H120Q134 58 134 72V92Z" className="fill-white stroke-ink-950" strokeWidth="5" />
      <path d="M78 80H134V92H78Z" className="fill-highlight-400" />
      <path d="M58 98Q58 90 68 90H144Q154 90 154 98T144 104H68Q58 104 58 98Z" className="fill-white stroke-ink-950" strokeWidth="5" />
    </svg>
  );
}

// A bat held up to the crowd.
function Bat() {
  return (
    <svg viewBox="0 0 80 300" className="prop prop-bat absolute bottom-24 left-1/2 h-[380px] -translate-x-1/2 overflow-visible" fill="none">
      <path d="M14 26Q14 4 40 4T66 26V186Q66 204 48 206H32Q14 204 14 186Z" className="fill-highlight-300 stroke-ink-950" strokeWidth="5" />
      <path d="M40 14V196" className="stroke-highlight-400" strokeWidth="8" strokeLinecap="round" />
      <path d="M32 206H48V296H32Z" className="fill-red-600 stroke-ink-950" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

function Wicket({ how }) {
  if (BARE_STUMPS.has(how)) return <Stumps />;
  if (how === DISMISSAL.CAUGHT) return <Catch />;
  if (how === DISMISSAL.LBW) return <Umpire />;
  return null;
}

// What happens around the banner of a moment. It follows what really happened: a catch looks like a catch.
export function Scene({ moment: { type, how, side }, match }) {
  const { colour } = teamLook(match[side], side === 'away' ? match.home : undefined);
  return (
    <div aria-hidden="true" className="scene absolute inset-0">
      {type === 'four' && (
        <>
          <span className="moment-four absolute bottom-3 left-0 flex items-center">
            <i className="h-9 w-[420px] rounded-l-full bg-linear-to-r from-transparent to-white/80" />
            <CricketBall className="-ml-10 size-20" />
          </span>
          <Sparks className="sparks-rope right-0 bottom-14" />
        </>
      )}
      {type === 'six' && (
        <>
          <Sparks className="sparks-sky bottom-[880px] left-1/2" />
          <CricketBall className="moment-six absolute size-28" />
          <Confetti colour={colour} />
        </>
      )}
      {type === 'wicket' && <Wicket how={how} />}
      {type === 'milestone' && <Bat />}
      {(type === 'milestone' || type === 'win') && <Confetti colour={colour} />}
      {type === 'win' && (
        <>
          <Sparks className="sparks-win-1 bottom-[640px] left-[22%]" />
          <Sparks className="sparks-win-2 bottom-[800px] left-[74%]" />
          <Sparks className="sparks-win-3 bottom-[560px] left-[52%]" />
        </>
      )}
    </div>
  );
}
