// Pure cricket rules: no I/O, no clock, no framework imports.
// Event shapes are validated by event.schema.js; this file checks cricket legality.
import {
  DELIVERY_KIND,
  DISMISSAL,
  EVENT,
  INNINGS_END,
  RUNS_FROM,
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

export function createInnings({ rules, battingLineup, bowlingLineup, target = null }) {
  for (const lineup of [battingLineup, bowlingLineup]) {
    check(
      lineup.length >= 2 && lineup.length <= rules.playersPerSide,
      'INVALID_LINEUP',
      `A side needs 2 to ${rules.playersPerSide} players`,
    );
  }
  const everyone = [...battingLineup, ...bowlingLineup];
  check(new Set(everyone).size === everyone.length, 'INVALID_LINEUP', 'A player is listed twice');

  return {
    rules: { ...rules },
    battingLineup: [...battingLineup],
    bowlingLineup: [...bowlingLineup],
    target,
    endReason: null,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    strikerId: null,
    nonStrikerId: null,
    bowlerId: null,
    freeHit: false,
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    overs: [],
  };
}

const currentOver = (state) => {
  const last = state.overs.at(-1);
  return last && !last.complete ? last : null;
};
const lastCompletedOver = (state) => state.overs.findLast((over) => over.complete);
const findPlayer = (list, playerId) => list.find((entry) => entry.playerId === playerId);

function swapStrike(state) {
  [state.strikerId, state.nonStrikerId] = [state.nonStrikerId, state.strikerId];
}

function addWicket(state, playerId, dismissal) {
  const batter = findPlayer(state.batters, playerId);
  batter.status = 'OUT';
  batter.dismissal = dismissal;
  state.wickets += 1;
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
  } else if (state.wickets >= state.battingLineup.length - 1) {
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
    state.batters.push({
      playerId,
      status: 'BATTING',
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dismissal: null,
    });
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
    addWicket(state, playerId, { kind: DISMISSAL.RETIRED_OUT, bowlerId: null, fielderId: null });
    endIfFinished(state);
  } else {
    findPlayer(state.batters, playerId).status = 'RETIRED_HURT';
  }
}

function bowlerChanged(state, { playerId }) {
  const { maxOversPerBowler } = state.rules;
  check(state.bowlingLineup.includes(playerId), 'NOT_IN_LINEUP', 'Bowler is not in the lineup');
  check(
    !lastCompletedOver(state)?.bowlerIds.includes(playerId),
    'CONSECUTIVE_OVERS',
    'A bowler cannot bowl in two overs in a row',
  );
  // A part over uses up a full over of the bowler's quota.
  const oversUsed = state.overs.filter(
    (over) => over.complete && over.bowlerIds.includes(playerId),
  ).length;
  check(
    maxOversPerBowler === null || oversUsed < maxOversPerBowler,
    'BOWLER_QUOTA',
    `Bowler has already bowled ${maxOversPerBowler} overs`,
  );
  state.bowlerId = playerId;
}

function checkWicketAllowed(state, { kind, runs, wicket }) {
  if (kind === WIDE) {
    check(OUT_OFF_WIDE.has(wicket.kind), 'INVALID_DISMISSAL', `Cannot be ${wicket.kind} off a wide`);
  }
  if (kind === NO_BALL || (state.freeHit && kind === LEGAL)) {
    check(
      OUT_OFF_NO_BALL.has(wicket.kind),
      'INVALID_DISMISSAL',
      `Cannot be ${wicket.kind} off a no-ball or free hit`,
    );
  }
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
    wicket = null,
  } = event;

  check(state.strikerId && state.nonStrikerId, 'BATTER_NEEDED', 'Choose the next batter first');
  check(state.bowlerId, 'BOWLER_NEEDED', 'Choose a bowler first');
  if (wicket) checkWicketAllowed(state, { kind, runs, wicket });

  const isLegal = kind === LEGAL;
  const fromBat = kind !== WIDE && runsFrom === RUNS_FROM.BAT;
  const isBye = kind !== WIDE && !fromBat;
  const penalty = kind === WIDE ? rules.wideRuns : kind === NO_BALL ? rules.noBallRuns : 0;
  const total = runs + penalty;
  const conceded = isBye ? penalty : total;

  let over = currentOver(state);
  if (!over) {
    over = {
      number: state.overs.length + 1,
      runs: 0,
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
    striker.runs += runs;
    if (boundary && runs === 4) striker.fours += 1;
    if (boundary && runs === 6) striker.sixes += 1;
  }

  bowler.runs += conceded;
  if (kind === WIDE) bowler.wides += 1;
  if (kind === NO_BALL) bowler.noBalls += 1;
  if (wicket && BOWLER_WICKETS.has(wicket.kind)) bowler.wickets += 1;

  over.runs += total;
  over.conceded += conceded;
  if (wicket) over.wickets += 1;
  over.balls.push({
    kind,
    runs,
    runsFrom: kind === WIDE ? null : runsFrom,
    boundary,
    total,
    wicket: wicket?.kind ?? null,
    freeHit: state.freeHit,
    strikerId: state.strikerId,
    bowlerId: state.bowlerId,
  });

  if (isLegal) {
    state.legalBalls += 1;
    bowler.legalBalls += 1;
    over.legalBalls += 1;
  }

  // A wide on a free hit does not use the free hit up.
  if (kind === NO_BALL) state.freeHit = rules.freeHitOnNoBall;
  else if (isLegal) state.freeHit = false;

  if (wicket) takeWicket(state, wicket, state.bowlerId);
  else if (runs % 2 === 1) swapStrike(state);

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
  [EVENT.INNINGS_CLOSED]: (state, { reason }) => {
    state.endReason = reason;
  },
};

function applyTo(state, event) {
  check(Object.hasOwn(HANDLERS, event.type), 'UNKNOWN_EVENT', `Unknown event: ${event.type}`);
  check(!state.endReason, 'INNINGS_OVER', 'The innings is over');
  HANDLERS[event.type](state, event);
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

const perOver = (runs, balls, ballsPerOver) => (balls > 0 ? (runs * ballsPerOver) / balls : null);

export function toSnapshot(state) {
  const { rules, target, endReason, legalBalls, extras } = state;
  const { ballsPerOver } = rules;
  const ballsRemaining = rules.oversPerInnings * ballsPerOver - legalBalls;
  const runsNeeded = target === null ? null : Math.max(0, target - state.runs);
  const started = state.overs.length > 0;

  return structuredClone({
    status: endReason ? 'COMPLETED' : started ? 'IN_PROGRESS' : 'NOT_STARTED',
    endReason,
    runs: state.runs,
    wickets: state.wickets,
    wicketsInHand: state.battingLineup.length - 1 - state.wickets,
    legalBalls,
    oversText: formatOvers(legalBalls, ballsPerOver),
    ballsRemaining,
    runRate: perOver(state.runs, legalBalls, ballsPerOver),
    target,
    runsNeeded,
    requiredRunRate:
      runsNeeded === null || endReason ? null : perOver(runsNeeded, ballsRemaining, ballsPerOver),
    extras: { ...extras, total: extras.wides + extras.noBalls + extras.byes + extras.legByes },
    strikerId: state.strikerId,
    nonStrikerId: state.nonStrikerId,
    bowlerId: state.bowlerId,
    needsBatter: !endReason && !(state.strikerId && state.nonStrikerId),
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
  for (const event of events) applyTo(state, event);
  return toSnapshot(state);
}
