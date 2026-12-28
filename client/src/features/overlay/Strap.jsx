import { useState } from 'react';
import { stageLabel } from '@cricket/shared';
import { BigScore } from '../../components/BigScore.jsx';
import { Crest } from '../../components/Crest.jsx';
import { matchTime, plural } from '../../lib/format.js';
import { BallDot } from '../live/BallDot.jsx';
import { methodText, otherSide, resultText, scoreLine, scoreText, TARGET_NAMES, tossSummary } from '../matches/score.js';
import { ballLabel } from '../scoring/ball.js';

const WING = 'absolute bottom-0 h-[116px] w-[720px] bg-panel shadow-2xl shadow-ink-950/60 ring-2 ring-white/15 ring-inset';
const PILL = 'absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-full px-6 py-1.5 text-[25px] leading-tight font-extrabold whitespace-nowrap tabular-nums';
// Long overs show their newest balls.
const SHOWN_BALLS = 8;

const opponentOf = (match, side) => (side === 'away' ? match.home : undefined);
const TeamCrest = ({ match, side, className }) => <Crest team={match[side]} opponent={opponentOf(match, side)} className={`absolute bottom-2 h-[132px] ${className}`} />;

// The middle: a stadium roof, whose gold edge fills up as the overs are bowled.
function Dome({ share, children }) {
  return (
    <div className="absolute bottom-0 left-1/2 h-[214px] w-[500px] -translate-x-1/2">
      <svg viewBox="0 0 500 214" className="absolute inset-0 size-full overflow-visible drop-shadow-2xl" fill="none">
        <path d="M4 214V170C4 70 110 6 250 6S496 70 496 170V214Z" className="fill-ink-950" />
        <path d="M4 212V170C4 70 110 6 250 6S496 70 496 170V212" className="stroke-white/25" strokeWidth="8" />
        <path d="M4 212V170C4 70 110 6 250 6S496 70 496 170V212" pathLength="100" strokeDasharray={`${share * 100} 200`} className="stroke-highlight-400 transition-[stroke-dasharray] duration-700" strokeWidth="8" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center pt-7 text-center">{children}</div>
    </div>
  );
}

function Batter({ row }) {
  if (!row) return <p className="pl-[26px] text-[27px] leading-tight font-semibold text-zinc-200">Next batter</p>;
  return (
    <p className={`flex items-center gap-3 text-[29px] leading-none ${row.onStrike ? 'font-extrabold' : 'font-semibold text-zinc-200'}`}>
      <span aria-hidden="true" className={`size-3.5 shrink-0 rounded-full ${row.onStrike ? 'bg-highlight-400 shadow-[0_0_14px_var(--highlight-400)]' : ''}`} />
      <span className="min-w-0 flex-1 truncate leading-tight">{row.player.name}</span>
      <span className="shrink-0 tabular-nums">
        <b className="text-[33px] font-extrabold text-white">{row.runs}</b> <span className="text-[23px] font-semibold text-zinc-200">({row.balls})</span>
      </span>
    </p>
  );
}

function pillText(innings) {
  if (innings.target !== null && !innings.endReason) {
    return `Need ${plural(innings.runsNeeded, 'run')} from ${plural(innings.ballsRemaining, 'ball')}${methodText(innings.revised)}`;
  }
  return innings.runRate === null ? null : `Run rate ${innings.runRate.toFixed(2)}`;
}

// The runs from each ball fly up off the score.
function RunsUp({ runs }) {
  const [last, setLast] = useState({ runs, gain: 0 });
  if (last.runs !== runs) setLast({ runs, gain: runs - last.runs });
  if (last.gain <= 0) return null;
  return (
    <b key={runs} aria-hidden="true" className="runs-up absolute bottom-[190px] left-1/2 text-[84px] leading-none font-extrabold text-highlight-400 tabular-nums [text-shadow:0_4px_18px_black]">
      +{last.gain}
    </b>
  );
}

// While a match is being played.
function LiveStrap({ match, innings }) {
  const { side, limits, ballsPerOver, legalBalls, oversText, overs, freeHit } = innings;
  const batters = innings.batting.filter(({ atCrease }) => atCrease);
  const over = overs.at(-1);
  // Once the next bowler is chosen, the over before is gone.
  const isNewOver = Boolean(innings.bowlerId) && over?.complete;
  const bowlerId = innings.bowlerId ?? over?.bowlerIds.at(-1);
  const bowler = match.sides[otherSide(side)].find(({ id }) => id === bowlerId);
  const figures = innings.bowling.find(({ playerId }) => playerId === bowlerId);
  const balls = isNewOver ? [] : (over?.balls ?? []);
  const pill = pillText(innings);
  const isTense = innings.target !== null && !innings.endReason && innings.ballsRemaining <= ballsPerOver;
  return (
    <>
      <div className={`${WING} strap-left left-0 rounded-l-full`}>
        <div className="flex h-full flex-col justify-center gap-2.5 pr-[128px] pl-[150px]">
          <Batter row={batters[0]} />
          {!innings.lastManStanding && <Batter row={batters[1]} />}
        </div>
      </div>
      <div className={`${WING} strap-right right-0 rounded-r-full`}>
        <div className="flex h-full flex-col justify-center gap-2 pr-[150px] pl-[128px]">
          <p className="flex items-center gap-3 text-[29px] leading-none font-extrabold">
            <span className="min-w-0 flex-1 truncate leading-tight">{bowler?.name ?? 'Next bowler'}</span>
            {bowler && (
              <span className="shrink-0 tabular-nums">
                <b className="text-[33px]">{figures ? `${figures.wickets}-${figures.runs}` : '0-0'}</b> <span className="text-[23px] font-semibold text-zinc-200">({figures?.oversText ?? '0.0'})</span>
              </span>
            )}
          </p>
          <ol className="flex h-10 items-center gap-2">
            {balls.slice(-SHOWN_BALLS).map((ball) => (
              <li key={ball.id}>
                <BallDot label={ballLabel(ball)} className="size-10! text-[19px]! motion-safe:animate-pop" />
              </li>
            ))}
            {freeHit && <li className="ml-1 rounded-full bg-highlight-400 px-3 py-1 text-[20px] leading-tight font-extrabold text-ink-950">Free hit</li>}
          </ol>
        </div>
      </div>
      <TeamCrest match={match} side={side} className="strap-left left-4" />
      <TeamCrest match={match} side={otherSide(side)} className="strap-right right-4" />
      <RunsUp runs={innings.runs} />
      <Dome share={Math.min(1, legalBalls / (limits.oversPerInnings * ballsPerOver))}>
        <p className="text-[24px] leading-none font-bold text-zinc-200 tabular-nums">
          <b className="font-extrabold text-highlight-400">{match[side].shortName}</b> {innings.superOver ? 'super over, ' : ''}
          {oversText} of {limits.oversPerInnings}
        </p>
        <div className="mt-2 origin-top scale-[1.45]">
          <BigScore runs={innings.runs} wickets={innings.wickets} size="md" />
        </div>
      </Dome>
      {pill && <p className={`${PILL} ${innings.target !== null ? 'bg-highlight-400 text-ink-950' : 'bg-white text-ink-950'} ${isTense ? 'pill-tense' : ''}`}>{pill}</p>}
    </>
  );
}

// Before, between and after the innings: both teams, with one thing to say in the middle.
function CardStrap({ match, title, text, winner }) {
  const name = (side) => (
    <b className={`line-clamp-2 min-w-0 flex-1 font-display text-[33px] leading-[1.2] font-black ${winner && winner !== side ? 'opacity-60' : ''}`}>{match[side].name}</b>
  );
  return (
    <>
      <div className={`${WING} strap-left left-0 rounded-l-full`}>
        <div className="flex h-full items-center pr-[225px] pl-[150px]">{name('home')}</div>
      </div>
      <div className={`${WING} strap-right right-0 rounded-r-full`}>
        <div className="flex h-full items-center pr-[150px] pl-[225px] text-right">{name('away')}</div>
      </div>
      <TeamCrest match={match} side="home" className="strap-left left-4" />
      <TeamCrest match={match} side="away" className="strap-right right-4" />
      <div className="absolute bottom-0 left-1/2 flex h-[190px] w-[720px] -translate-x-1/2 flex-col items-center justify-center gap-2.5 rounded-[95px] bg-ink-950 px-14 text-center shadow-2xl shadow-ink-950/60 ring-8 ring-highlight-400 ring-inset">
        <p className="line-clamp-2 text-[38px] leading-[1.15] font-extrabold text-highlight-400 tabular-nums">{title}</p>
        <p className="line-clamp-2 text-[25px] leading-tight font-semibold text-zinc-200 tabular-nums">{text}</p>
      </div>
    </>
  );
}

const breakTitle = ({ revised, target }) => `${TARGET_NAMES[revised] ?? 'Target'} ${target}`;

// innings: the one being played, or about to start. null before the first ball.
export function Strap({ match, innings }) {
  const where = [match.tournament.name, match.stage ? stageLabel(match.stage) : `Match ${match.number}`].join(', ');
  if (match.result) return <CardStrap match={match} winner={match.result.winner} title={resultText(match.result, match)} text={match.score.length > 0 ? scoreLine(match) : where} />;
  if (!innings) return <CardStrap match={match} title={match.toss ? tossSummary(match) : where} text={match.toss ? where : matchTime(match)} />;
  if (innings.target !== null && innings.batters.length === 0) {
    const first = match.score.findLast(({ side }) => side !== innings.side);
    const setting = match[otherSide(innings.side)].shortName;
    return (
      <CardStrap
        match={match}
        title={breakTitle(innings)}
        text={`${first ? `${setting} made ${scoreText(first)}. ` : ''}${match[innings.side].shortName} need ${plural(innings.runsNeeded, 'run')} from ${plural(innings.ballsRemaining, 'ball')}`}
      />
    );
  }
  return <LiveStrap match={match} innings={innings} />;
}
