// Pure cricket rules: no I/O, no clock, no framework imports.
// Event shapes are validated by event.schema.js; this file checks cricket legality.
import { bowlerProblem, withOvers } from './bowling.limits.js';
import { parScore, resourcesLeft, sameResources } from './dls.js';
import {
  DELIVERY_KIND,
  DISMISSAL,
  EVENT,
  INNINGS_END,
  REVISED,
  RUNS_FROM,
  SIDE,
  WICKET_END,
} from './events.js';

const { WIDE, NO_BALL, LEGAL } = DELIVERY_KIND;

const BOWLER_WICKETS = new Set([
  DISMISSAL.BOWLED,
  DISMISSAL.CAUGHT,
  DISMISSAL.LBW,
  DISMISSAL.STUMPED,
  DISMISSAL.HIT_WICKET,
]);
const EITHER_BATTER_OUT = new Set([DISMISSAL.RUN_OUT, DISMISSAL.OBSTRUCTING_FIELD]);
const RUNS_ALLOWED = EITHER_BATTER_OUT;
const OUT_OFF_WIDE = new Set([
  DISMISSAL.RUN_OUT,
  DISMISSAL.STUMPED,
  DISMISSAL.HIT_WICKET,
  DISMISSAL.OBSTRUCTING_FIELD,
]);
// Applies to free hits as well as no-balls.
const OUT_OFF_NO_BALL = new Set([
  DISMISSAL.RUN_OUT,
  DISMISSAL.OBSTRUCTING_FIELD,
  DISMISSAL.HIT_BALL_TWICE,
]);

export class ScoringError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ScoringError';
    this.code = code;
  }
}

function check(condition, code, message) {
  if (!condition) throw new ScoringError(code, message);
}

// penaltyRuns: runs the batting side was awarded while it was bowling.
// overs: how many the innings starts with, if rain has already taken some.
// firstResources: in a chase, what the first side had to make its runs with. See dls.js.
export function createInnings({
  rules,
  battingLineup,
  bowlingLineup,
  target = null,
  penaltyRuns = 0,
  overs = rules.oversPerInnings,
  firstResources = null,
}) {
  for (const lineup of [battingLineup, bowlingLineup]) {
    check(
      lineup.length >= 2 && lineup.length <= rules.playersPerSide,
      'INVALID_LINEUP',
      `A side needs 2 to ${rules.playersPerSide} players`,
    );
  }
  const everyone = [...battingLineup, ...bowlingLineup];
  check(new Set(everyone).size === everyone.length, 'INVALID_LINEUP', 'A player is listed twice');

  const resources = resourcesLeft(overs * rules.ballsPerOver, 0);
  const state = {
    fullRules: rules,
    // With the overs the innings has now.
    rules: withOvers(rules, overs),
    battingLineup: [...battingLineup],
    bowlingLineup: [...bowlingLineup],
    // What the target is worked out from: the runs to match, and the resources they were made with.
    chase: target === null ? null : { runs: target - 1, resources: firstResources ?? resources, agreed: false },
    target,
    resources,
    revisions: [],
    endReason: null,
    runs: penaltyRuns,
    wickets: 0,
    // Balls that count towards the over, which includes wides when they are not re-bowled.
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: penaltyRuns },
    wicketDeductions: 0,
    penaltyRunsConceded: 0,
    strikerId: null,
    nonStrikerId: null,
    bowlerId: null,
    freeHit: false,
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    overs: [],
  };
  setTarget(state);
  state.startTarget = state.target;
  return state;
}

const currentOver = (state) => {
  const last = state.overs.at(-1);
  return last && !last.complete ? last : null;
};
const findPlayer = (list, playerId) => list.find((entry) => entry.playerId === playerId);

// rules.wicketLimit is only set for a super over.
const maxWickets = ({ rules, battingLineup }) =>
  Math.min(rules.wicketLimit ?? Infinity, battingLineup.length - (rules.lastManStands ? 0 : 1));

const ballsLeft = ({ rules, legalBalls }) => rules.oversPerInnings * rules.ballsPerOver - legalBalls;
const resourcesNow = (state) => resourcesLeft(ballsLeft(state), state.wickets / maxWickets(state));

// The score that would tie the match, if the side has these resources in all.
// Penalty runs given away in the chase are added whole, as the ICC does.
const parWith = ({ chase, penaltyRunsConceded }, resources) => parScore(chase.runs, chase.resources, resources) + penaltyRunsConceded;

function setTarget(state) {
  if (state.chase) state.target = parWith(state, state.resources) + 1;
}

// True once everyone has had a turn and one batter is left. A retired hurt batter may still rejoin.
const isLastManStanding = (state) =>
  state.rules.lastManStands &&
  state.batters.length === state.battingLineup.length &&
  Boolean(state.strikerId) !== Boolean(state.nonStrikerId);

const hasBatters = (state) =>
  Boolean(state.strikerId && state.nonStrikerId) || isLastManStanding(state);

function swapStrike(state) {
  [state.strikerId, state.nonStrikerId] = [state.nonStrikerId, state.strikerId];
}

const newBatter = (playerId) => ({
  playerId,
  status: 'BATTING',
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  dismissal: null,
});

function addWicket(state, playerId, { kind, bowlerId = null, fielderId = null }) {
  const batter = findPlayer(state.batters, playerId);
  batter.status = 'OUT';
  batter.dismissal = { kind, bowlerId, fielderId };
  state.wickets += 1;
  // Retiring is the batter's own choice, so it costs a wicket but no runs.
  if (kind !== DISMISSAL.RETIRED_OUT) {
    state.runs -= state.rules.wicketPenaltyRuns;
    state.wicketDeductions += state.rules.wicketPenaltyRuns;
  }
  state.fallOfWickets.push({
    wicket: state.wickets,
    playerId,
    runs: state.runs,
    legalBalls: state.legalBalls,
  });
}

function endIfFinished(state) {
  const { rules, target } = state;
  if (target !== null && state.runs >= target) {
    state.endReason = INNINGS_END.TARGET_REACHED;
  } else if (state.wickets >= maxWickets(state)) {
    state.endReason = INNINGS_END.ALL_OUT;
  } else if (state.legalBalls >= rules.oversPerInnings * rules.ballsPerOver) {
    state.endReason = INNINGS_END.OVERS_COMPLETE;
  }
}

function batterIn(state, { playerId }) {
  check(state.battingLineup.includes(playerId), 'NOT_IN_LINEUP', 'Batter is not in the lineup');
  check(!state.strikerId || !state.nonStrikerId, 'NO_VACANCY', 'Two batters are already in');

  const existing = findPlayer(state.batters, playerId);
  if (existing) {
    check(existing.status === 'RETIRED_HURT', 'ALREADY_BATTED', 'Batter is already in or out');
    existing.status = 'BATTING';
  } else {
    state.batters.push(newBatter(playerId));
  }

  if (!state.strikerId) state.strikerId = playerId;
  else state.nonStrikerId = playerId;
}

function batterRetired(state, { playerId, out }) {
  const onStrike = state.strikerId === playerId;
  check(onStrike || state.nonStrikerId === playerId, 'NOT_BATTING', 'Player is not batting');

  if (onStrike) state.strikerId = null;
  else state.nonStrikerId = null;

  if (out) {
    addWicket(state, playerId, { kind: DISMISSAL.RETIRED_OUT });
    endIfFinished(state);
  } else {
    findPlayer(state.batters, playerId).status = 'RETIRED_HURT';
  }
}

function nonStrikerRunOut(state) {
  check(state.strikerId && state.nonStrikerId, 'BATTER_NEEDED', 'There is no non-striker');
  check(state.bowlerId, 'BOWLER_NEEDED', 'Choose a bowler first');
  addWicket(state, state.nonStrikerId, { kind: DISMISSAL.RUN_OUT, fielderId: state.bowlerId });
  state.nonStrikerId = null;
  endIfFinished(state);
}

function batterTimedOut(state, { playerId }) {
  check(state.battingLineup.includes(playerId), 'NOT_IN_LINEUP', 'Batter is not in the lineup');
  check(!state.strikerId || !state.nonStrikerId, 'NO_VACANCY', 'Two batters are already in');
  check(!findPlayer(state.batters, playerId), 'ALREADY_BATTED', 'Batter is already in or out');
  state.batters.push(newBatter(playerId));
  addWicket(state, playerId, { kind: DISMISSAL.TIMED_OUT });
  endIfFinished(state);
}

function penaltyRuns(state, { awardedTo, runs = 5 }) {
  if (awardedTo === SIDE.BATTING) {
    state.runs += runs;
    state.extras.penalties += runs;
    endIfFinished(state);
  } else {
    // They belong to the other side's innings, which raises the target if it is already over.
    state.penaltyRunsConceded += runs;
    setTarget(state);
  }
}

function oversRevised(state, { overs, target = null }) {
  const now = state.rules.oversPerInnings;
  const begun = Math.ceil(state.legalBalls / state.rules.ballsPerOver);
  check(!state.rules.wicketLimit, 'SUPER_OVER', 'A super over is always one over');
  check(overs >= begun, 'OVERS_BOWLED', `They are already in over ${begun}`);
  check(overs < now || (overs === now && target !== null), 'NOT_FEWER', `Choose fewer than ${now} overs`);
  check(target === null || state.chase, 'NO_CHASE', 'There is no target until the second innings');

  const before = resourcesNow(state);
  state.rules = withOvers(state.fullRules, overs);
  state.resources -= before - resourcesNow(state);
  // Whatever happens later is worked out from the agreed target.
  if (target !== null) state.chase = { runs: target - 1 - state.penaltyRunsConceded, resources: state.resources, agreed: true };
  setTarget(state);
  state.revisions = [
    ...state.revisions,
    { overs, isFewer: overs < now, target: state.target, ballsBowled: state.overs.reduce((total, over) => total + over.balls.length, 0) },
  ];
  endIfFinished(state);
}

function inningsClosed(state, { reason }) {
  if (reason === INNINGS_END.STOPPED) {
    check(!state.rules.wicketLimit, 'SUPER_OVER', 'Stop the super over instead');
    check(state.legalBalls > 0, 'NOTHING_BOWLED', 'No ball has been bowled yet. Abandon the match instead');
    state.resources -= resourcesNow(state);
    setTarget(state);
  }
  state.endReason = reason;
}

function bowlerChanged(state, { playerId, exception = false }) {
  check(state.bowlingLineup.includes(playerId), 'NOT_IN_LINEUP', 'Bowler is not in the lineup');
  // With a small side, the limits can leave nobody allowed to bowl. Only then may they be broken.
  const problem = bowlerProblem(state, playerId);
  const nobodyCan = () => state.bowlingLineup.every((id) => bowlerProblem(state, id));
  if (problem && !(exception && nobodyCan())) throw new ScoringError(problem.code, problem.message);
  state.bowlerId = playerId;
}

function wallRunsFor(state, { wallZoneId, fromBat, boundary }) {
  if (!wallZoneId) return 0;
  const zone = state.rules.wallZones.find(({ id }) => id === wallZoneId);
  check(zone, 'UNKNOWN_WALL', 'This wall is not in the match rules');
  check(fromBat && !boundary, 'INVALID_WALL_HIT', 'Wall runs only count off the bat, without a boundary');
  return zone.runs;
}

export function canBeOut(dismissal, { kind, freeHit }) {
  if (kind === WIDE) return OUT_OFF_WIDE.has(dismissal);
  return OUT_OFF_NO_BALL.has(dismissal) || !(kind === NO_BALL || freeHit);
}

function checkWicketAllowed(state, { kind, runs, wicket }) {
  check(
    canBeOut(wicket.kind, { kind, freeHit: state.freeHit }),
    'INVALID_DISMISSAL',
    `Cannot be ${wicket.kind} off ${kind === WIDE ? 'a wide' : 'a no-ball or free hit'}`,
  );
  check(
    runs === 0 || RUNS_ALLOWED.has(wicket.kind),
    'INVALID_DISMISSAL',
    `No runs can be scored when a batter is ${wicket.kind}`,
  );
  if (EITHER_BATTER_OUT.has(wicket.kind)) {
    check(
      [state.strikerId, state.nonStrikerId].includes(wicket.playerOutId),
      'NOT_BATTING',
      'The player out is not batting',
    );
  }
}

function takeWicket(state, wicket, bowlerId) {
  const { strikerId, nonStrikerId } = state;
  const eitherBatter = EITHER_BATTER_OUT.has(wicket.kind);
  const playerOutId = eitherBatter ? wicket.playerOutId : strikerId;
  const survivorId = playerOutId === strikerId ? nonStrikerId : strikerId;
  // The new batter comes in at the end where the wicket fell, even if the batters crossed.
  const fellAtStrikerEnd = !eitherBatter || wicket.end === WICKET_END.STRIKER;

  addWicket(state, playerOutId, {
    kind: wicket.kind,
    bowlerId: BOWLER_WICKETS.has(wicket.kind) ? bowlerId : null,
    fielderId: wicket.fielderId ?? null,
  });
  state.strikerId = fellAtStrikerEnd ? null : survivorId;
  state.nonStrikerId = fellAtStrikerEnd ? survivorId : null;
}

function delivery(state, event) {
  const { rules } = state;
  const {
    kind = LEGAL,
    runs = 0,
    runsFrom = RUNS_FROM.BAT,
    boundary = false,
    wallZoneId = null,
    wicket = null,
  } = event;

  check(hasBatters(state), 'BATTER_NEEDED', 'Choose the next batter first');
  check(state.bowlerId, 'BOWLER_NEEDED', 'Choose a bowler first');

  const countsInOver = kind === LEGAL || (kind === WIDE && !rules.rebowlWides);
  const fromBat = kind !== WIDE && runsFrom === RUNS_FROM.BAT;
  const wallRuns = wallRunsFor(state, { wallZoneId, fromBat, boundary });
  if (wicket) checkWicketAllowed(state, { kind, runs: runs + wallRuns, wicket });
  check(
    !isLastManStanding(state) || (runs % 2 === 0 && wallRuns % 2 === 0),
    'LAST_MAN_ODD_RUNS',
    'The last batter can only score even runs',
  );

  const isBye = kind !== WIDE && !fromBat;
  const penalty = kind === WIDE ? rules.wideRuns : kind === NO_BALL ? rules.noBallRuns : 0;
  const total = runs + wallRuns + penalty;
  const conceded = isBye ? penalty : total;

  let over = currentOver(state);
  if (!over) {
    over = {
      number: state.overs.length + 1,
      // Runs off the bat and extras, before wicket deductions. totalAfter is the team total.
      runs: 0,
      totalAfter: 0,
      conceded: 0,
      wickets: 0,
      legalBalls: 0,
      complete: false,
      bowlerIds: [],
      balls: [],
    };
    state.overs.push(over);
  }
  if (!over.bowlerIds.includes(state.bowlerId)) over.bowlerIds.push(state.bowlerId);

  let bowler = findPlayer(state.bowlers, state.bowlerId);
  if (!bowler) {
    bowler = {
      playerId: state.bowlerId,
      legalBalls: 0,
      maidens: 0,
      runs: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    };
    state.bowlers.push(bowler);
  }

  state.runs += total;
  if (kind === WIDE) state.extras.wides += total;
  if (kind === NO_BALL) state.extras.noBalls += penalty;
  if (isBye) state.extras[runsFrom === RUNS_FROM.BYE ? 'byes' : 'legByes'] += runs;

  const striker = findPlayer(state.batters, state.strikerId);
  if (kind !== WIDE) striker.balls += 1;
  if (fromBat) {
    // A wall declared as 4 or 6 counts as a four or six.
    const hit = boundary ? runs : wallRuns;
    striker.runs += runs + wallRuns;
    if (hit === 4) striker.fours += 1;
    if (hit === 6) striker.sixes += 1;
  }

  bowler.runs += conceded;
  if (kind === WIDE) bowler.wides += 1;
  if (kind === NO_BALL) bowler.noBalls += 1;
  if (wicket && BOWLER_WICKETS.has(wicket.kind)) bowler.wickets += 1;

  over.runs += total;
  over.conceded += conceded;
  if (wicket) over.wickets += 1;
  const ball = {
    id: event.id ?? null,
    kind,
    runs,
    runsFrom: kind === WIDE ? null : runsFrom,
    boundary,
    wallZoneId,
    total,
    wicket: wicket?.kind ?? null,
    freeHit: state.freeHit,
    strikerId: state.strikerId,
    bowlerId: state.bowlerId,
  };
  over.balls.push(ball);

  if (countsInOver) {
    state.legalBalls += 1;
    bowler.legalBalls += 1;
    over.legalBalls += 1;
  }

  // A wide on a free hit does not use the free hit up.
  if (kind === NO_BALL) state.freeHit = rules.freeHitOnNoBall;
  else if (kind === LEGAL) state.freeHit = false;

  if (wicket) takeWicket(state, wicket, state.bowlerId);
  // Wall runs are awarded, not run, so they do not change the strike.
  else if (runs % 2 === 1) swapStrike(state);

  // How the innings stood after this ball.
  Object.assign(ball, {
    playerOutId: wicket ? state.fallOfWickets.at(-1).playerId : null,
    totalAfter: state.runs,
    wicketsAfter: state.wickets,
    legalBallsAfter: state.legalBalls,
  });

  if (over.legalBalls === rules.ballsPerOver) {
    over.complete = true;
    if (over.conceded === 0 && over.bowlerIds.length === 1) bowler.maidens += 1;
    state.bowlerId = null;
    swapStrike(state);
  }

  endIfFinished(state);
}

const HANDLERS = {
  [EVENT.BATTER_IN]: batterIn,
  [EVENT.BATTER_RETIRED]: batterRetired,
  [EVENT.BOWLER_CHANGED]: bowlerChanged,
  [EVENT.STRIKE_SWAPPED]: swapStrike,
  [EVENT.DELIVERY]: delivery,
  [EVENT.INNINGS_CLOSED]: inningsClosed,
  [EVENT.NON_STRIKER_RUN_OUT]: nonStrikerRunOut,
  [EVENT.BATTER_TIMED_OUT]: batterTimedOut,
  [EVENT.PENALTY_RUNS]: penaltyRuns,
  [EVENT.OVERS_REVISED]: oversRevised,
};

function applyTo(state, event) {
  check(Object.hasOwn(HANDLERS, event.type), 'UNKNOWN_EVENT', `Unknown event: ${event.type}`);
  check(!state.endReason, 'INNINGS_OVER', 'The innings is over');
  HANDLERS[event.type](state, event);

  if (isLastManStanding(state) && !state.strikerId) swapStrike(state);
  const over = state.overs.at(-1);
  if (over) over.totalAfter = state.runs;
}

// Copies only what handlers modify. Finished overs, balls and dismissals never change, so they are shared.
function copyState(state) {
  const overs = [...state.overs];
  const last = overs.pop();
  if (last) overs.push({ ...last, bowlerIds: [...last.bowlerIds], balls: [...last.balls] });

  return {
    ...state,
    extras: { ...state.extras },
    batters: state.batters.map((batter) => ({ ...batter })),
    bowlers: state.bowlers.map((bowler) => ({ ...bowler })),
    fallOfWickets: [...state.fallOfWickets],
    overs,
  };
}

// Returns a new state and leaves the given one untouched, even when the event is rejected.
export function applyEvent(state, event) {
  const next = copyState(state);
  applyTo(next, event);
  return next;
}

export function formatOvers(legalBalls, ballsPerOver) {
  return `${Math.floor(legalBalls / ballsPerOver)}.${legalBalls % ballsPerOver}`;
}

// 'DLS' or 'AGREED' when the target is not simply one more than the first side made. Otherwise null.
function howRevised({ chase, resources }) {
  if (!chase) return null;
  if (!sameResources(chase.resources, resources)) return REVISED.DLS;
  return chase.agreed ? REVISED.AGREED : null;
}

const perOver = (runs, balls, ballsPerOver) => (balls > 0 ? (runs * ballsPerOver) / balls : null);

export function toSnapshot(state) {
  const { rules, target, endReason, legalBalls, extras } = state;
  const { ballsPerOver } = rules;
  const ballsRemaining = ballsLeft(state);
  const runsNeeded = target === null ? null : Math.max(0, target - state.runs);
  const started = state.overs.length > 0;

  return structuredClone({
    status: endReason ? 'COMPLETED' : started ? 'IN_PROGRESS' : 'NOT_STARTED',
    endReason,
    runs: state.runs,
    wickets: state.wickets,
    wicketsInHand: maxWickets(state) - state.wickets,
    legalBalls,
    ballsPerOver,
    oversText: formatOvers(legalBalls, ballsPerOver),
    ballsRemaining,
    runRate: perOver(state.runs, legalBalls, ballsPerOver),
    // The rules that rain can change, as they stand now.
    limits: { oversPerInnings: rules.oversPerInnings, maxOversPerBowler: rules.maxOversPerBowler, extraBowlerOvers: rules.extraBowlerOvers },
    resources: state.resources,
    revisions: state.revisions,
    target,
    // As the innings began, before any rain in it.
    startTarget: state.startTarget,
    revised: howRevised(state),
    // In a chase, the score that would tie the match if play stopped now.
    parNow: state.chase && !endReason && legalBalls > 0 ? parWith(state, state.resources - resourcesNow(state)) : null,
    runsNeeded,
    requiredRunRate:
      runsNeeded === null || endReason ? null : perOver(runsNeeded, ballsRemaining, ballsPerOver),
    extras: { ...extras, total: extras.wides + extras.noBalls + extras.byes + extras.legByes + extras.penalties },
    wicketDeductions: state.wicketDeductions,
    penaltyRunsConceded: state.penaltyRunsConceded,
    strikerId: state.strikerId,
    nonStrikerId: state.nonStrikerId,
    bowlerId: state.bowlerId,
    needsBatter: !endReason && !hasBatters(state),
    lastManStanding: !endReason && isLastManStanding(state),
    needsBowler: !endReason && !state.bowlerId,
    freeHit: !endReason && state.freeHit,
    batters: state.batters.map((batter) => ({
      ...batter,
      strikeRate: batter.balls > 0 ? (batter.runs * 100) / batter.balls : null,
    })),
    bowlers: state.bowlers.map((bowler) => ({
      ...bowler,
      oversText: formatOvers(bowler.legalBalls, ballsPerOver),
      economy: perOver(bowler.runs, bowler.legalBalls, ballsPerOver),
    })),
    fallOfWickets: state.fallOfWickets.map((fall) => ({
      ...fall,
      oversText: formatOvers(fall.legalBalls, ballsPerOver),
    })),
    overs: state.overs,
  });
}

export function computeInnings(setup, events) {
  const state = createInnings(setup);
  for (const event of events) {
    try {
      applyTo(state, event);
    } catch (error) {
      if (error instanceof ScoringError) error.eventId = event.id;
      throw error;
    }
  }
  return toSnapshot(state);
}
