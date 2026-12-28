import { bowlerProblem, computeMatch, DISMISSAL, EVENT, WICKET_END } from '@cricket/shared';
import { makeBall, PLAIN } from '../scoring/ball.js';

const squad = (side, names) => names.map((name, index) => ({ id: `${side}${index + 1}`, name }));

// A made-up match, near the end of a close chase. It lives only on this page, and nothing is sent anywhere.
export const DEMO_MATCH = {
  id: 'demo',
  number: 1,
  tournament: { name: 'Friday Night League' },
  home: { id: 'demo-tigers', name: 'Turf Tigers', shortName: 'TT' },
  away: { id: 'demo-owls', name: 'Night Owls', shortName: 'NO' },
  rules: {
    oversPerInnings: 6, ballsPerOver: 6, playersPerSide: 7, maxOversPerBowler: null, extraBowlers: 0, extraBowlerOvers: null, wideRuns: 1, noBallRuns: 1,
    freeHitOnNoBall: true, rebowlWides: true, lastManStands: false, wicketPenaltyRuns: 0, wallZones: [],
  },
  toss: { winner: 'home', decision: 'BAT' },
  sides: {
    home: squad('t', ['Rohan', 'Imran', 'Kabir', 'Joel', 'Sameer', 'Tej', 'Vikas']),
    away: squad('o', ['Asha', 'Dev', 'Meera', 'Farhan', 'Nikhil', 'Sara', 'Yash']),
  },
};

const setup = { rules: DEMO_MATCH.rules, toss: DEMO_MATCH.toss, sides: { home: DEMO_MATCH.sides.home.map(({ id }) => id), away: DEMO_MATCH.sides.away.map(({ id }) => id) } };
const otherSide = (side) => (side === 'home' ? 'away' : 'home');
export const demoState = (log) => computeMatch(setup, log);

// Adds an event, then the next batter and bowler when they are due, so a visitor only ever scores balls.
function addTo(log, event, turn) {
  const next = [...log];
  const push = (added) => next.push({ id: `${turn}-${next.length}`, seq: next.length + 1, innings: demoState(next).innings.length, event: added });
  if (event) push(event);
  for (;;) {
    const { innings, result } = demoState(next);
    const now = innings.at(-1);
    if (result) return next;
    if (now.needsBatter) {
      const { id } = DEMO_MATCH.sides[now.side].find((player) => !now.batters.some(({ playerId }) => playerId === player.id));
      push({ type: EVENT.BATTER_IN, playerId: id });
    } else if (now.needsBowler) {
      // The last to bat bowl first, in turn.
      const bowlers = DEMO_MATCH.sides[otherSide(now.side)].slice(-3).toReversed();
      const due = bowlers[now.overs.length % bowlers.length];
      const able = [due, ...bowlers].find(({ id }) => !bowlerProblem({ rules: DEMO_MATCH.rules, overs: now.overs }, id));
      push({ type: EVENT.BOWLER_CHANGED, playerId: able.id });
    } else return next;
  }
}

const WICKET = 'W';
const FIRST = [1, 4, 0, 1, 2, 1, 0, 6, 1, 1, 0, 4, WICKET, 1, 2, 1, 4, 0, 1, 1, 6, 0, 1, 2, 4, 1, WICKET, 1, 0, 1, 6, 1, 1, 2, 4, 1];
const CHASE = [4, 0, 6, 1, 1, 2, 1, 4, 1, 1, WICKET, 0, 6, 2, 1, 0, 1, 4, 1, 1, 6, 2, 0, 1];

const ballOf = (runs) =>
  runs === WICKET ? makeBall(PLAIN, { wicket: { kind: DISMISSAL.BOWLED } }, DEMO_MATCH.rules) : makeBall(PLAIN, { runs, boundary: runs === 4 || runs === 6 }, DEMO_MATCH.rules);

const openingLog = () => [...FIRST, ...CHASE].reduce((log, runs, index) => addTo(log, ballOf(runs), `p${index}`), addTo([], null, 'start'));

// history: the log after each tap, oldest first, so Undo goes back one. taps: only ever grows, so no id is used twice.
export function newDemo() {
  return { history: [openingLog()], taps: 0 };
}

export function demoReducer(demo, action) {
  const { history } = demo;
  const taps = demo.taps + 1;
  if (action.type === 'undo') return history.length > 1 ? { history: history.slice(0, -1), taps } : demo;
  if (action.type === 'restart') return { history: history.slice(0, 1), taps };
  if (demoState(history.at(-1)).result) return demo;
  return { history: [...history, addTo(history.at(-1), action.event, `t${taps}`)], taps };
}

// The match as the live page and the overlay know it.
export function demoMatch(log) {
  const { status, result, innings } = demoState(log);
  return { ...DEMO_MATCH, status, result, score: innings.filter(({ batters }) => batters.length > 0) };
}

// The ways out that need nothing more from the visitor.
export function wicketFor(kind, innings) {
  const [keeper] = DEMO_MATCH.sides[otherSide(innings.side)];
  if (kind === DISMISSAL.CAUGHT) return { kind, fielderId: keeper.id };
  if (kind === DISMISSAL.RUN_OUT) return { kind, fielderId: keeper.id, playerOutId: innings.strikerId, end: WICKET_END.STRIKER };
  return { kind };
}

export const DEMO_WICKETS = [DISMISSAL.BOWLED, DISMISSAL.CAUGHT, DISMISSAL.LBW, DISMISSAL.RUN_OUT];
