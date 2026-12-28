import { useEffect, useRef, useState } from 'react';
import { BigScore } from '../../components/BigScore.jsx';
import { Crest } from '../../components/Crest.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { plural } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { BallDot } from '../live/BallDot.jsx';
import { otherSide, resultText } from '../matches/score.js';
import { isInFront } from '../overlay/Moment.jsx';
import { Scene } from '../overlay/Scene.jsx';
import '../overlay/overlay.css';
import { ballLabel, describeBall } from '../scoring/ball.js';

// The overlay's scenes are drawn this wide. Here they are scaled down, but never so far that they get lost.
const SCENE_WIDTH = 1740;
const MIN_SCALE = 0.3;

function useSceneScale() {
  const ref = useRef(null);
  const [scale, setScale] = useState(MIN_SCALE);
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setScale(Math.max(MIN_SCALE, contentRect.width / SCENE_WIDTH)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, scale];
}

const BANNERS = {
  milestone: 'bg-panel text-white ring-3 ring-highlight-400 ring-inset',
  wicket: 'bg-linear-to-r from-red-800 via-red-600 to-red-800 text-white',
};

// The overlay's big moments, with words that can be read at this size.
function BoardMoment({ moment, match, scale }) {
  const { type, title, name, countTo, detail } = moment;
  const scene = (
    <div className="absolute bottom-3 left-1/2 h-[1080px] origin-bottom" style={{ width: SCENE_WIDTH, marginLeft: -SCENE_WIDTH / 2, transform: `scale(${scale})` }}>
      <Scene moment={moment} match={match} />
    </div>
  );
  const inFront = isInFront(moment);
  return (
    <div className="pointer-events-none absolute inset-0">
      {!inFront && scene}
      <div className={`moment-sweep absolute inset-x-2 bottom-2 flex h-15 items-center justify-between gap-3 overflow-hidden rounded-full px-6 leading-tight font-bold sm:h-17 sm:px-8 ${BANNERS[type] ?? 'bg-highlight-400 text-ink-950'}`}>
        <span className="moment-word shrink-0 font-display text-3xl font-black italic sm:text-4xl">{title}</span>
        <span className="moment-rise min-w-0 text-right">
          <b className="block truncate font-extrabold sm:text-lg">{name}</b>
          <span className="block truncate text-sm tabular-nums">{[countTo, detail].filter(Boolean).join(' ')}</span>
        </span>
      </div>
      {inFront && scene}
    </div>
  );
}

function Player({ name, figures, isOn }) {
  return (
    <p className={`flex min-w-0 items-center gap-2 leading-tight ${isOn ? 'font-extrabold' : 'font-semibold text-zinc-200'}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${isOn ? 'bg-highlight-400' : ''}`} />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="shrink-0 tabular-nums">{figures}</span>
    </p>
  );
}

// The spectators' half: the score as it reaches every phone, with the overlay's animations.
// isLarge: fills the half on large screens.
export function CrowdSide({ match, innings, moment, isLarge = false, className = '' }) {
  const [ref, scale] = useSceneScale();
  const isWide = useMediaQuery('(min-width: 64rem)');
  const { side } = innings;
  const team = match[side];
  const batters = innings.batting.filter(({ atCrease }) => atCrease);
  const over = innings.overs.at(-1);
  const bowling = innings.bowling.find(({ playerId }) => playerId === (innings.bowlerId ?? over?.bowlerIds.at(-1)));
  // A bowler has no figures until the first ball.
  const bowler = bowling?.player ?? match.sides[otherSide(side)].find(({ id }) => id === innings.bowlerId);
  const isNewOver = Boolean(innings.bowlerId) && over?.complete;
  const balls = isNewOver ? [] : (over?.balls ?? []);
  return (
    <section ref={ref} aria-label="What everyone sees" className={`on-primary relative isolate flex min-w-0 flex-col justify-between gap-2 overflow-hidden rounded-2xl bg-ink-950/60 p-3 text-white ring-1 ring-white/25 ring-inset sm:gap-3 sm:p-5 ${className}`}>
      <Stadium className="w-full opacity-60" />
      <div className="flex items-center gap-3 sm:gap-4">
        <Crest team={team} opponent={side === 'away' ? match.home : undefined} className={`h-13 sm:h-20 ${isLarge ? 'lg:h-28' : ''}`} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-display text-lg font-black sm:text-2xl">{team.name}</p>
          <p className="text-sm text-zinc-200 tabular-nums">
            {innings.oversText} of {plural(match.rules.oversPerInnings, 'over')}
          </p>
        </div>
        <div role="status">
          <BigScore runs={innings.runs} wickets={innings.wickets} size={isLarge && isWide ? 'lg' : 'md'} />
        </div>
      </div>
      <p className="font-extrabold text-highlight-400 tabular-nums sm:text-xl">
        {match.result ? resultText(match.result, match) : `Need ${plural(innings.runsNeeded, 'run')} from ${plural(innings.ballsRemaining, 'ball')}`}
      </p>
      <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:text-base">
        <div className="min-w-0 space-y-1">
          {batters.map((row) => (
            <Player key={row.playerId} name={row.player.name} figures={`${row.runs} (${row.balls})`} isOn={row.onStrike} />
          ))}
        </div>
        <div className="min-w-0 space-y-1.5">
          {bowler && <Player name={bowler.name} figures={bowling ? `${bowling.wickets}-${bowling.runs}` : '0-0'} />}
          {/* Long overs show their newest balls. */}
          <ol className="flex h-6 gap-1 overflow-hidden pl-4 sm:h-7">
            {balls.slice(-6).map((ball) => (
              <li key={ball.id}>
                <BallDot label={ballLabel(ball)} className="size-6! text-xs! motion-safe:animate-pop sm:size-7!" />
                <span className="sr-only">{describeBall(ball)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {moment && <BoardMoment key={moment.key} moment={moment} match={match} scale={scale} />}
    </section>
  );
}
