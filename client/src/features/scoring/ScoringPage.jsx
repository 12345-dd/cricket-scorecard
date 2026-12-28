import { CloudOff, CloudUpload, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, Navigate, useBlocker, useParams } from 'react-router';
import {
  bowlerProblem, chaseSetup, computeMatch, EVENT, formatOvers, INNINGS_END, MATCH_STATUS, previewRevision, SIDE,
} from '@cricket/shared';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { resultText, scoreLine, scoreText } from '../matches/score.js';
import { describeBall, makeBall, PLAIN, withWall } from './ball.js';
import { FixPanel } from './FixPanel.jsx';
import { Panel, TileGrid } from './Panel.jsx';
import { PlayerPanel } from './PlayerPanel.jsx';
import { PadFooter, RunPad } from './RunPad.jsx';
import { Scoreboard } from './Scoreboard.jsx';
import { createScoringSession, replaceBall } from './session.js';
import { WicketPanel } from './WicketPanel.jsx';

// A second tap this soon is a slip, and could land on whatever has just replaced the first button.
const DOUBLE_TAP_MS = 350;
const BOWLER_NOTES = { CONSECUTIVE_OVERS: 'Bowled the last over', BOWLER_QUOTA: 'No overs left' };
const other = (side) => (side === 'home' ? 'away' : 'home');

function SaveStatus({ unsaved, offline }) {
  if (unsaved === 0) return null;
  const Icon = offline ? CloudOff : CloudUpload;
  return (
    <p role="status" className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold whitespace-nowrap ${offline ? 'bg-highlight-300 text-ink-950' : 'text-zinc-600'}`}>
      <Icon size={17} aria-hidden="true" />
      {offline ? `${unsaved} not sent yet` : <span className="max-sm:sr-only">Saving…</span>}
    </p>
  );
}

function useSession(match, path) {
  const [session] = useState(() => {
    const ids = (side) => match.sides[side].map(({ id }) => id);
    return createScoringSession({
      setup: { rules: match.rules, toss: match.toss, sides: { home: ids('home'), away: ids('away') } },
      fetchLog: () => request('GET', `${path}/events`),
      send: (entries) => request('POST', `${path}/events`, { entries }),
    });
  });
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    session.start();
    window.addEventListener('online', session.flush);
    return () => {
      session.stop();
      window.removeEventListener('online', session.flush);
    };
  }, [session]);

  // Unsent balls would be lost by leaving the page.
  const { unsaved } = state;
  useEffect(() => {
    if (unsaved === 0) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  const blocker = useBlocker(unsaved > 0);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(`${plural(unsaved, 'change')} not sent yet. Leave and lose ${unsaved === 1 ? 'it' : 'them'}?`)) blocker.proceed();
    else blocker.reset();
  }, [blocker, unsaved]);

  return [session, state];
}

function Console({ match, path, matchPage }) {
  const [session, { log, unsaved, offline, error, loadError }] = useSession(match, path);
  const [mode, setMode] = useState(PLAIN);
  // Which choice is open in place of the run pad: { name, ...details }, or null.
  const [open, setOpen] = useState(null);
  const lastTap = useRef(0);

  const state = useMemo(
    () =>
      log &&
      computeMatch(
        { rules: match.rules, toss: match.toss, sides: { home: match.sides.home.map(({ id }) => id), away: match.sides.away.map(({ id }) => id) } },
        log,
      ),
    [log, match],
  );
  const names = useMemo(() => new Map([...match.sides.home, ...match.sides.away].map(({ id, name }) => [id, name])), [match]);
  const nameOf = (id) => names.get(id);

  const title = `${match.home.shortName} v ${match.away.shortName}`;
  const frame = (children) => (
    <Page title={title} back={{ to: matchPage, label: 'Back to the match' }} status={<SaveStatus unsaved={unsaved} offline={offline} />}>
      {children}
    </Page>
  );
  if (!state) return frame(loadError ? <LoadError error={loadError} onRetry={session.load} /> : <Loading />);

  const { rules } = match;
  const number = state.innings.length;
  const innings = state.innings[number - 1];
  const batting = innings.side;
  const bowling = other(batting);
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

  function fixBall(ballId, ball) {
    const setup = {
      rules,
      battingLineup: match.sides[batting].map(({ id }) => id),
      bowlingLineup: match.sides[bowling].map(({ id }) => id),
      ...(number === 2 && chaseSetup(state.innings[0])),
    };
    const entries = session.logOf(number);
    const change = replaceBall(entries, ballId, ball);
    const { valid, movedBalls } = previewRevision(setup, entries, change);
    if (!valid) {
      session.fail('This would change who bowled or batted later. Use Undo to go back to that ball instead.');
      return;
    }
    const moved = movedBalls.length;
    if (moved > 0 && !window.confirm(`This changes the strike, so ${plural(moved, 'later ball')} will move to the other batter. Is that right?`)) return;
    record(change);
  }

  function batterPanel() {
    const opening = innings.batters.length < 2;
    const timedOut = open?.name === 'timed-out';
    const options = match.sides[batting].flatMap(({ id, name }) => {
      const played = innings.batters.find(({ playerId }) => playerId === id);
      if (!played) return [{ id, name }];
      return played.status === 'RETIRED_HURT' && !timedOut ? [{ id, name, note: `Retired on ${played.runs}` }] : [];
    });
    const onlyRetired = options.length > 0 && options.every(({ note }) => note);
    const noneLeft = options.length === 0 || onlyRetired;
    return (
      <PlayerPanel
        title={timedOut ? 'Who was timed out?' : opening ? (innings.strikerId ? 'Who is at the other end?' : 'Who faces the first ball?') : 'Who is in next?'}
        detail={match[batting].name}
        players={options}
        onPick={(playerId) => record({ type: timedOut ? EVENT.BATTER_TIMED_OUT : EVENT.BATTER_IN, playerId })}
        onBack={timedOut ? close : undefined}
        action={
          !timedOut && (
            <div className="flex shrink-0 gap-2">
              {noneLeft && (
                <Button
                  variant="secondary"
                  className="px-3"
                  onClick={() => window.confirm('End the innings? Nobody else can bat.') && record({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.NO_BATTERS_LEFT })}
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
    const options = match.sides[bowling].map(({ id, name }) => {
      const problem = bowlerProblem({ rules, overs: innings.overs }, id);
      const figures = innings.bowlers.find(({ playerId }) => playerId === id);
      return {
        id,
        name,
        problem,
        note: (problem && BOWLER_NOTES[problem.code]) || (figures && `${figures.wickets}-${figures.runs} (${formatOvers(figures.legalBalls, rules.ballsPerOver)})`),
      };
    });
    const nobodyCan = options.every(({ problem }) => problem);
    return (
      <PlayerPanel
        title={changing ? 'Who takes over the ball?' : 'Who bowls next?'}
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
        onBack={() => setOpen(null)}
        onOut={({ wicket, runs }) => {
          // Only a run out or obstruction can follow byes or a wall hit.
          const used = 'playerOutId' in wicket ? mode : { ...PLAIN, kind: mode.kind };
          record(makeBall(used, { runs, wicket }, rules, innings));
        }}
      />
    ),
    bowler: bowlerPanel,
    more: () => (
      <Panel title="More" onBack={close}>
        <TileGrid
          options={[
            { key: 'fix', label: 'Correct an earlier ball', disabled: innings.overs.length === 0, onClick: show('fix') },
            { key: 'bowler', label: 'Change bowler mid-over', onClick: show('bowler') },
            { key: 'retire', label: 'Batter retires', onClick: show('retire') },
            {
              key: 'non-striker',
              label: 'Bowler runs out non-striker',
              disabled: innings.lastManStanding,
              onClick: () => window.confirm(`${nameOf(innings.nonStrikerId)} is run out by the bowler?`) && record({ type: EVENT.NON_STRIKER_RUN_OUT }),
            },
            { key: 'penalty', label: 'Penalty runs', onClick: show('penalty') },
            {
              key: 'abandon',
              label: 'Abandon match',
              onClick: () => window.confirm('Abandon the match with no result?') && record({ type: EVENT.INNINGS_CLOSED, reason: INNINGS_END.ABANDONED }),
            },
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
    return (
      <Panel title={resultText(state.result, match)} detail={scoreLine({ ...match, score: state.innings })}>
        <p className="text-zinc-600">Made a mistake? Undo takes you back to the last ball.</p>
        <div className="mt-auto grid grid-cols-2 gap-2">
          {undoButton}
          <Link to={matchPage} className={buttonClass()}>
            Done
          </Link>
        </div>
      </Panel>
    );
  }

  function inningsBreak() {
    const [first] = state.innings;
    return (
      <Panel title="Innings break" detail={`${match[first.side].name} made ${scoreText(first)}`}>
        <p className="font-semibold">
          {match[batting].name} need {plural(innings.target, 'run')} to win from {plural(rules.oversPerInnings, 'over')}.
        </p>
        <div className="mt-auto grid grid-cols-2 gap-2">
          {undoButton}
          <Button onClick={show('chase')}>Start the chase</Button>
        </div>
      </Panel>
    );
  }

  function currentPanel() {
    if (state.status === MATCH_STATUS.COMPLETED) return finished();
    if (number === 2 && innings.batters.length === 0 && open?.name !== 'chase') return inningsBreak();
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

  const canSwap = !innings.endReason && innings.strikerId && innings.nonStrikerId;
  return frame(
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 sm:gap-4 lg:grid lg:max-h-160 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:grid-rows-[minmax(0,1fr)]">
      <Scoreboard innings={innings} rules={rules} teamName={match[batting].name} nameOf={nameOf} onSwap={canSwap ? () => record({ type: EVENT.STRIKE_SWAPPED }) : undefined} />
      <div className="relative flex max-h-160 min-h-0 flex-1 flex-col gap-2">
        {/* On phones it lies over the scoreboard, so the buttons never move or shrink. */}
        {error && (
          <button type="button" aria-label={`${error} Close this message`} onClick={() => session.fail(null)} className="text-left max-lg:absolute max-lg:inset-x-2 max-lg:bottom-full max-lg:z-10">
            <FormError>{error}</FormError>
          </button>
        )}
        {currentPanel()}
      </div>
    </div>,
  );
}

export function ScoringPage() {
  const { tournamentId, matchId } = useParams();
  const matchPage = `/tournaments/${tournamentId}/matches/${matchId}`;
  const { data, error, reload } = useResource(matchPage);
  const match = data?.match;
  usePageTitle(match ? `Scoring ${match.home.shortName} v ${match.away.shortName}` : 'Scoring');

  if (!match) {
    return (
      <Page title="Scoring" back={{ to: matchPage, label: 'Back to the match' }}>
        {error ? <LoadError error={error} onRetry={reload} /> : <Loading />}
      </Page>
    );
  }
  if (!match.toss || !match.canScore) return <Navigate to={matchPage} replace />;
  return <Console key={match.id} match={match} path={matchPage} matchPage={matchPage} />;
}
