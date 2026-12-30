import { CirclePlus, CircleSlash, CloudOff, CloudRain, CloudUpload, LogOut, Pencil, RefreshCw, Trophy, Undo2, UserX } from 'lucide-react';
import { confirmToast } from '../../lib/toast.jsx';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import {
  bowlerProblem, chaseSetup, computeMatch, EVENT, FINAL_STAGE, formatOvers, INNINGS_END, isExtraOver, MATCH_STATUS, previewRevision, SIDE,
  superOverRules,
} from '@cricket/shared';
import { Button, buttonClass, IconButton } from '../../components/Button.jsx';
import { Crest } from '../../components/Crest.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { Stage } from '../../components/Stage.jsx';
import { request } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { teamLook } from '../../lib/teamLook.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { resultText, scoreLine } from '../matches/score.js';
import { describeBall, makeBall, PLAIN, withWall } from './ball.js';
import { BreakPanel } from './BreakPanel.jsx';
import { FixPanel } from './FixPanel.jsx';
import { Panel, TileGrid } from './Panel.jsx';
import { PlayerPanel } from './PlayerPanel.jsx';
import { ProblemPanel } from './ProblemPanel.jsx';
import { PadFooter, RunPad } from './RunPad.jsx';
import { createSaver } from './savedMatches.js';
import { FewerOversPanel, RainPanel } from './RainPanel.jsx';
import { Scoreboard } from './Scoreboard.jsx';
import { createScoringSession, replaceBall } from './session.js';
import { useScoringMatch } from './useScoringMatch.js';
import { WicketPanel } from './WicketPanel.jsx';

// A second tap this soon is a slip, and could land on whatever has just replaced the first button.
const DOUBLE_TAP_MS = 350;
const BOWLER_NOTES = { CONSECUTIVE_OVERS: 'Bowled the last over', BOWLER_QUOTA: 'No overs left' };
const other = (side) => (side === 'home' ? 'away' : 'home');

const setupOf = ({ rules, toss, sides }) => {
  const ids = (side) => sides[side].map(({ id }) => id);
  return { rules, toss, sides: { home: ids('home'), away: ids('away') } };
};

function SaveStatus({ unsaved, offline, isKept }) {
  if (unsaved === 0) return null;
  const Icon = offline ? CloudOff : CloudUpload;
  return (
    <p role="status" className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold whitespace-nowrap ${offline ? 'bg-highlight-300 text-ink-950' : 'text-zinc-600'}`}>
      <Icon size={17} aria-hidden="true" />
      {offline ? (isKept ? `${unsaved} to send` : 'Keep this page open') : <span className="max-sm:sr-only">Saving…</span>}
    </p>
  );
}

// Returns the session, its state, and whether this device is able to keep the match.
function useSession({ match, saved, path, userId }) {
  const [isKept, setIsKept] = useState(true);
  const [session] = useState(() =>
    createScoringSession({
      setup: setupOf(match),
      saved,
      save: createSaver({ matchId: match.id, userId, match }, setIsKept),
      fetchLog: () => request('GET', `${path}/events`),
      send: (entries) => request('POST', `${path}/events`, { entries }),
    }),
  );
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    // Asks the browser not to clear this device's copy when space runs low.
    navigator.storage?.persist?.();
    const wake = () => document.visibilityState === 'visible' && session.flush();
    session.start();
    window.addEventListener('online', session.flush);
    document.addEventListener('visibilitychange', wake);
    return () => {
      session.stop();
      window.removeEventListener('online', session.flush);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [session]);

  // Some private windows cannot keep anything. Then leaving would lose unsent balls.
  const atRisk = !isKept && state.unsaved > 0;
  useEffect(() => {
    if (!atRisk) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  return [session, state, isKept];
}

function Console({ match, saved, path, userId, onForget }) {
  const [session, { log, unsaved, offline, error, loadError, problem }, isKept] = useSession({ match, saved, path, userId });
  const [mode, setMode] = useState(PLAIN);
  // Which choice is open in place of the run pad: { name, ...details }, or null.
  const [open, setOpen] = useState(null);
  const lastTap = useRef(0);

  const state = useMemo(() => log && computeMatch(setupOf(match), log), [log, match]);
  const names = useMemo(() => new Map([...match.sides.home, ...match.sides.away].map(({ id, name }) => [id, name])), [match]);
  const nameOf = (id) => names.get(id);

  const title = `${match.home.shortName} v ${match.away.shortName}`;
  const frame = (children, tools) => (
    <Page title={title} back={{ to: path, label: 'Back to the match' }} status={!problem && <><SaveStatus unsaved={unsaved} offline={offline} isKept={isKept} />{tools}</>}>
      {children}
    </Page>
  );
  if (!state) return frame(loadError ? <LoadError error={loadError} onRetry={session.load} /> : <Loading />);

  // The super over joins the match when its first batter is chosen.
  const isStarting = open?.name === 'super-over' && Boolean(state.nextSuperOver);
  const number = state.innings.length + (isStarting ? 1 : 0);
  const innings = isStarting ? state.nextSuperOver : state.innings[number - 1];
  const fullRules = innings.superOver ? superOverRules(match.rules) : match.rules;
  // Rain can cut the overs.
  const rules = { ...fullRules, ...innings.limits };
  const isChase = number % 2 === 0;
  const batting = innings.side;
  const bowling = other(batting);
  const opponentOf = (side) => (side === 'away' ? match.home : undefined);
  const lookOf = (side) => teamLook(match[side], opponentOf(side));
  const close = () => {
    setOpen(null);
    setMode(PLAIN);
    session.fail(null);
  };

  function once(action) {
    return (...args) => {
      if (Date.now() - lastTap.current < DOUBLE_TAP_MS) return;
      lastTap.current = Date.now();
      action(...args);
    };
  }
  const record = once((...events) => {
    if (session.add(number, ...events)) {
      navigator.vibrate?.(12);
      setOpen(null);
      setMode(PLAIN);
    }
  });
  const undo = session.canUndo()
    ? once(() => {
        session.undo();
        close();
      })
    : undefined;
  const undoButton = undo && (
    <Button variant="secondary" onClick={undo} className="shrink-0 px-3.5">
      <Undo2 size={18} aria-hidden="true" />
      Undo
    </Button>
  );
  const show = (name, details) =>
    once(() => {
      session.fail(null);
      setOpen({ name, ...details });
    });

  async function fixBall(ballId, ball) {
    const setup = {
      rules: fullRules,
      battingLineup: match.sides[batting].map(({ id }) => id),
      bowlingLineup: match.sides[bowling].map(({ id }) => id),
      ...(isChase && chaseSetup(state.innings[number - 2])),
    };
    const entries = session.logOf(number);
    const change = replaceBall(entries, ballId, ball);
    const { valid, movedBalls } = previewRevision(setup, entries, change);
    if (!valid) {
      session.fail('This would change who bowled or batted later. Use Undo to go back to that ball instead.');
      return;
    }
    const moved = movedBalls.length;
    if (moved > 0 && !(await confirmToast(`This changes the strike, so ${plural(moved, 'later ball')} will move to the other batter. Is that right?`, { confirmLabel: 'Confirm', danger: false }))) return;
    record(change);
  }

  function batterPanel() {
    const opening = innings.batters.length < 2;
    const timedOut = open?.name === 'timed-out';
    const options = match.sides[batting].flatMap(({ id, name, ...marks }) => {
      const played = innings.batters.find(({ playerId }) => playerId === id);
      if (!played) return [{ id, name, ...marks }];
      return played.status === 'RETIRED_HURT' && !timedOut ? [{ id, name, ...marks, note: `Retired on ${played.runs}` }] : [];
    });
    const onlyRetired = options.length > 0 && options.every(({ note }) => note);
    const noneLeft = options.length === 0 || onlyRetired;
    return (
      <PlayerPanel
        title={timedOut ? 'Who was timed out?' : opening ? (innings.strikerId ? 'Who is at the other end?' : 'Who faces the first ball?') : 'Who is in next?'}
        detail={match[batting].name}
        step={opening && !timedOut ? (innings.strikerId ? 2 : 1) : undefined}
        look={lookOf(batting)}
        players={options}
        onPick={(playerId) => record({ type: timedOut ? EVENT.BATTER_TIMED_OUT : EVENT.BATTER_IN, playerId })}
        onBack={timedOut || isStarting ? close : undefined}
        action={
          !timedOut && !isStarting && (
            <div className="flex shrink-0 gap-2">
              {noneLeft && (
                <Button
                  variant="secondary"
                  className="px-3"
                  onClick={async () => {
                    if (await confirmToast('End the innings? Nobody else can bat.', { confirmLabel: 'End innings' })) {
                      record({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.NO_BATTERS_LEFT });
                    }
                  }}
                >
                  End innings
                </Button>
              )}
              {!opening && !noneLeft && (
                <Button variant="secondary" className="px-3" onClick={show('timed-out')}>
                  Timed out
                </Button>
              )}
              {undoButton}
            </div>
          )
        }
      />
    );
  }

  function bowlerPanel() {
    const changing = !innings.needsBowler;
    const options = match.sides[bowling].map(({ id, name, ...marks }) => {
      const problem = bowlerProblem({ rules, overs: innings.overs }, id);
      const figures = innings.bowlers.find(({ playerId }) => playerId === id);
      const figuresText = figures && `${figures.wickets}-${figures.runs} (${formatOvers(figures.legalBalls, rules.ballsPerOver)})`;
      return {
        id,
        name,
        ...marks,
        problem,
        note: problem ? BOWLER_NOTES[problem.code] : [figuresText, isExtraOver({ rules, overs: innings.overs }, id) && 'extra over'].filter(Boolean).join(', '),
      };
    });
    const nobodyCan = options.every(({ problem }) => problem);
    return (
      <PlayerPanel
        title={changing ? 'Who takes over the ball?' : 'Who bowls next?'}
        step={!changing && innings.overs.length === 0 ? 3 : undefined}
        look={lookOf(bowling)}
        detail={nobodyCan ? 'Everyone has reached a limit, so anyone may bowl' : match[bowling].name}
        players={options.map(({ problem, ...option }) => ({ ...option, disabled: option.id === innings.bowlerId || (Boolean(problem) && !nobodyCan) }))}
        onPick={(playerId) => record({ type: EVENT.BOWLER_CHANGED, playerId, ...(nobodyCan && { exception: true }) })}
        onBack={changing ? close : undefined}
        action={!changing && undoButton}
      />
    );
  }

  const batters = [innings.strikerId, innings.nonStrikerId].filter(Boolean).map((id) => ({ id, name: nameOf(id) }));
  const PANELS = {
    wall: () => (
      <Panel title="Which wall did it hit?" onBack={() => setOpen(open.ball ? { name: 'fix-ball', ball: open.ball } : null)}>
        <TileGrid
          options={rules.wallZones.map((wall) => ({
            key: wall.id,
            label: `${wall.label}, ${wall.runs}`,
            onClick: () => {
              setMode(withWall(mode, wall.id));
              setOpen(open.ball ? { name: 'fix-ball', ball: open.ball } : null);
            },
          }))}
        />
      </Panel>
    ),
    wicket: () => (
      <WicketPanel
        mode={mode}
        innings={innings}
        batters={batters}
        fielders={match.sides[bowling]}
        fieldingLook={lookOf(bowling)}
        onBack={() => setOpen(null)}
        onOut={({ wicket, runs }) => {
          // Only a run out or obstruction can follow byes or a wall hit.
          const used = 'playerOutId' in wicket ? mode : { ...PLAIN, kind: mode.kind };
          record(makeBall(used, { runs, wicket }, rules, innings));
        }}
      />
    ),
    bowler: bowlerPanel,
    rain: () => (
      <RainPanel innings={innings} batting={match[batting]} bowling={match[bowling]} isPlayoff={Boolean(match.stage)} onFewer={show('fewer-overs')} onRecord={record} onBack={close} />
    ),
    'fewer-overs': () => (
      <FewerOversPanel
        innings={innings}
        ballsPerOver={rules.ballsPerOver}
        preview={(event) => computeMatch(setupOf(match), [...log, { id: 'preview', seq: (log.at(-1)?.seq ?? 0) + 1, innings: number, event }]).innings[number - 1]}
        onRecord={record}
        onBack={show('rain')}
      />
    ),
    more: () => (
      <Panel title="More" onBack={close}>
        <TileGrid
          options={[
            { key: 'fix', label: 'Correct an earlier ball', icon: Pencil, disabled: innings.overs.length === 0, onClick: show('fix') },
            { key: 'bowler', label: 'Change bowler mid-over', icon: RefreshCw, onClick: show('bowler') },
            { key: 'retire', label: 'Batter retires', icon: LogOut, onClick: show('retire') },
            {
              key: 'non-striker',
              label: 'Bowler runs out non-striker',
              icon: UserX,
              disabled: innings.lastManStanding,
              onClick: async () => {
                if (await confirmToast(`${nameOf(innings.nonStrikerId)} is run out by the bowler?`, { confirmLabel: 'Confirm' })) {
                  record({ type: EVENT.NON_STRIKER_RUN_OUT });
                }
              },
            },
            { key: 'penalty', label: 'Penalty runs', icon: CirclePlus, onClick: show('penalty') },
            innings.superOver
              ? {
                  key: 'stop',
                  icon: CircleSlash,
                  label: 'Stop the super over',
                  onClick: async () => {
                    const msg = `Stop the super over? ${match.stage ? 'The team placed higher goes through.' : 'The match stays tied.'}`;
                    if (await confirmToast(msg, { confirmLabel: 'Stop super over' })) {
                      record({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.ABANDONED });
                    }
                  },
                }
              : { key: 'rain', label: 'Rain, DLS or abandon', icon: CloudRain, onClick: show('rain') },
          ]}
        />
      </Panel>
    ),
    retire: () => (
      <Panel title="Who retires?" detail="A batter who is hurt can come back in later" onBack={show('more')}>
        <TileGrid
          options={batters.flatMap(({ id, name }) =>
            [false, true].map((out) => ({
              key: `${id}-${out}`,
              label: `${name}, ${out ? 'out' : 'hurt'}`,
              onClick: () => record({ type: EVENT.BATTER_RETIRED, playerId: id, out }),
            })),
          )}
        />
      </Panel>
    ),
    penalty: () => (
      <Panel title="Who gets 5 penalty runs?" onBack={show('more')}>
        <TileGrid
          options={[SIDE.BATTING, SIDE.BOWLING].map((side) => ({
            key: side,
            label: match[side === SIDE.BATTING ? batting : bowling].name,
            onClick: () => record({ type: EVENT.PENALTY_RUNS, awardedTo: side, runs: 5 }),
          }))}
        />
      </Panel>
    ),
    fix: () => <FixPanel innings={innings} nameOf={nameOf} onPick={(ball) => show('fix-ball', { ball })()} onBack={show('more')} />,
    'fix-ball': () => (
      <RunPad
        title="What was this ball?"
        detail={`Recorded as: ${describeBall(open.ball)}`}
        mode={mode}
        onMode={setMode}
        innings={{ freeHit: open.ball.freeHit, lastManStanding: false }}
        rules={rules}
        onWall={show('wall', { ball: open.ball })}
        onRun={(key) => fixBall(open.ball.id, makeBall(mode, key, rules))}
        onBack={() => {
          setMode(PLAIN);
          show('fix')();
        }}
      />
    ),
  };

  function finished() {
    const { result, nextSuperOver } = state;
    // A playoff has to send someone through.
    const needsWinner = Boolean(match.stage) && Boolean(nextSuperOver);
    const isTitle = match.stage === FINAL_STAGE && Boolean(result.winner);
    const shown = result.winner ? [result.winner] : ['home', 'away'];
    return (
      <Panel title={resultText(result, match)} detail={scoreLine({ ...match, score: state.innings })}>
        <Stage className="flex-1 gap-2 p-4 sm:gap-5 short:p-2">
          {isTitle && (
            <p className="flex items-center gap-2 rounded-full bg-highlight-400 px-4 py-1.5 font-extrabold text-ink-950 motion-safe:animate-pop sm:text-xl">
              <Trophy size={20} aria-hidden="true" />
              Champions
            </p>
          )}
          <div className="flex items-center gap-6">
            {shown.map((side) => (
              <Crest key={side} team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-20 motion-safe:animate-pop sm:h-36 short:h-16" />
            ))}
          </div>
          <p className="font-display text-xl leading-tight font-black sm:text-3xl max-sm:short:hidden">{result.winner ? match[result.winner].name : result.type === 'TIE' ? 'All square' : 'No result'}</p>
          <p className="text-sm text-zinc-200 sm:text-base">
            {nextSuperOver
              ? `${needsWinner ? 'This match needs a winner. ' : ''}One over and two wickets each. ${match[nextSuperOver.side].name} bat first.`
              : 'Made a mistake? Undo takes you back to the last ball.'}
          </p>
        </Stage>
        {nextSuperOver && (
          <Button variant="accent" onClick={show('super-over')} className="min-h-13 w-full text-lg">
            {result.superOver ? 'Play another super over' : 'Play a super over'}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          {undoButton}
          <Link to={path} className={buttonClass(nextSuperOver ? 'secondary' : 'primary')}>
            {needsWinner ? 'Decide later' : nextSuperOver ? 'Leave it tied' : 'Done'}
          </Link>
        </div>
      </Panel>
    );
  }

  const inningsBreak = () => (
    <BreakPanel match={match} first={state.innings[number - 2]} innings={innings} rules={rules} nameOf={nameOf} undoButton={undoButton} onStart={show('chase')} />
  );

  function currentPanel() {
    if (problem) {
      return (
        <ProblemPanel
          problem={problem}
          match={match}
          setup={setupOf(match)}
          log={log}
          unsaved={unsaved}
          onKeepMine={() => {
            if (session.keepMine()) close();
          }}
          onForget={onForget}
          onRetry={session.retry}
        />
      );
    }
    if (state.status === MATCH_STATUS.COMPLETED && !isStarting) return finished();
    // Rain can come at any time, even while someone is being chosen.
    if (['rain', 'fewer-overs'].includes(open?.name)) return PANELS[open.name]();
    if (isChase && innings.batters.length === 0 && open?.name !== 'chase') return inningsBreak();
    if (innings.needsBatter) return batterPanel();
    if (innings.needsBowler) return bowlerPanel();
    if (open && PANELS[open.name]) return PANELS[open.name]();
    return (
      <RunPad
        mode={mode}
        onMode={setMode}
        innings={innings}
        rules={rules}
        onWall={() => (mode.wallZoneId ? setMode(PLAIN) : show('wall')())}
        onRun={(key) => record(makeBall(mode, key, rules, innings))}
        footer={<PadFooter onUndo={undo} onWicket={show('wicket')} onMore={show('more')} />}
      />
    );
  }

  const canRain = !problem && state.status !== MATCH_STATUS.COMPLETED && !innings.superOver;
  const canSwap = !problem && !innings.endReason && innings.strikerId && innings.nonStrikerId;
  return frame(
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 sm:gap-4 lg:grid lg:max-h-190 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:grid-rows-[minmax(0,1fr)]">
      <Scoreboard innings={innings} rules={rules} team={match[batting]} opponent={opponentOf(batting)} look={lookOf(batting)} bowlingLook={lookOf(bowling)} nameOf={nameOf} onSwap={canSwap ? () => record({ type: EVENT.STRIKE_SWAPPED }) : undefined} />
      <div className="relative flex max-h-160 min-h-0 lg:max-h-none flex-1 flex-col gap-2">
        {/* On phones it lies over the scoreboard, so the buttons never move or shrink. */}
        {error && (
          <button type="button" aria-label={`${error} Close this message`} onClick={() => session.fail(null)} className="text-left max-lg:absolute max-lg:inset-x-2 max-lg:bottom-full max-lg:z-10">
            <FormError>{error}</FormError>
          </button>
        )}
        {currentPanel()}
      </div>
    </div>,
    canRain && <IconButton icon={CloudRain} label="Rain, DLS or abandon" onClick={show('rain')} />,
  );
}

export function ScoringPage() {
  const { tournamentId, matchId } = useParams();
  const { user } = useAuth();
  const path = `/tournaments/${tournamentId}/matches/${matchId}`;
  const { match, saved, error, otherTab, attempt, startAgain } = useScoringMatch(path, matchId, user.id);
  usePageTitle(match ? `Scoring ${match.home.shortName} v ${match.away.shortName}` : 'Scoring');

  if (!match) {
    return (
      <Page title="Scoring" back={{ to: path, label: 'Back to the match' }}>
        {otherTab && <p className="font-semibold">This match is open for scoring in another tab. Close that one to score here.</p>}
        {!otherTab && (error ? <LoadError error={error} onRetry={startAgain} /> : <Loading />)}
      </Page>
    );
  }
  if (!(saved?.unsent > 0) && (!match.toss || !match.canScore || match.isAbandoned)) return <Navigate to={path} replace />;
  return <Console key={attempt} match={match} saved={saved} path={path} userId={user.id} onForget={() => startAgain({ forget: true })} />;
}
