import { useEffect, useState } from 'react';
import { Crest } from '../../components/Crest.jsx';
import { DISMISSAL } from '@cricket/shared';
import { Scene } from './Scene.jsx';

const RISING = new Set([DISMISSAL.CAUGHT, DISMISSAL.LBW]);
const COUNT_DELAY_MS = 600;
const COUNT_MS = 1200;

// A number that runs up from nothing.
function CountUp({ to }) {
  const [shown, setShown] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0));
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const start = performance.now() + COUNT_DELAY_MS;
    let frame;
    const step = (now) => {
      const share = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      setShown(Math.round(to * (1 - (1 - share) ** 2)));
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return shown;
}

const LOOKS = {
  four: 'bg-highlight-400 text-ink-950',
  six: 'bg-highlight-400 text-ink-950',
  milestone: 'bg-panel text-white ring-[6px] ring-highlight-400 ring-inset',
  win: 'bg-highlight-400 text-ink-950',
  wicket: 'bg-linear-to-r from-red-800 via-red-600 to-red-800 text-white',
};

// The gloves, umpire and bat rise from behind the banner. Balls and stumps fly over it.
export const isInFront = ({ type, how }) => type === 'four' || (type === 'wicket' && !RISING.has(how));

// A big moment, which sweeps across the score for a few seconds.
// The word is in the heading font. That font is never used for digits.
export function Moment({ moment, match }) {
  const { type, title, side, name, countTo, detail } = moment;
  const isWord = !/\d/.test(title);
  const inFront = isInFront(moment);
  return (
    <div role="status" className="absolute inset-x-0 bottom-0 h-[1080px]">
      {!inFront && <Scene moment={moment} match={match} />}
      <div className={`moment-sweep on-primary absolute -inset-x-3 -bottom-5 h-[172px] overflow-hidden rounded-full shadow-2xl shadow-ink-950/60 ${LOOKS[type]}`}>
        <span aria-hidden="true" className="moment-beam absolute inset-y-0 left-0 w-60 bg-linear-to-r from-transparent via-white/60 to-transparent" />
        <div className="absolute inset-y-0 left-6 flex w-[560px] items-center gap-5">
          <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-[116px]" />
          <b className="moment-rise line-clamp-2 min-w-0 wrap-anywhere text-[38px] leading-[1.1] font-extrabold">{name}</b>
        </div>
        <p className={`moment-word absolute inset-0 grid place-items-center text-[118px] leading-none font-black ${isWord ? 'font-display italic' : 'tabular-nums'}`}>{title}</p>
        <p className="moment-rise absolute inset-y-0 right-14 flex w-[500px] items-center justify-end text-right text-[34px] leading-[1.15] font-bold tabular-nums">
          <span className="line-clamp-2">
            {countTo && <b className="text-[56px] font-extrabold text-highlight-400"><CountUp to={countTo} /> </b>}
            {detail}
          </span>
        </p>
      </div>
      {inFront && <Scene moment={moment} match={match} />}
    </div>
  );
}
