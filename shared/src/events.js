export const EVENT = Object.freeze({
  BATTER_IN: 'BATTER_IN',
  BATTER_RETIRED: 'BATTER_RETIRED',
  BOWLER_CHANGED: 'BOWLER_CHANGED',
  STRIKE_SWAPPED: 'STRIKE_SWAPPED',
  DELIVERY: 'DELIVERY',
  INNINGS_CLOSED: 'INNINGS_CLOSED',
  NON_STRIKER_RUN_OUT: 'NON_STRIKER_RUN_OUT',
  BATTER_TIMED_OUT: 'BATTER_TIMED_OUT',
  PENALTY_RUNS: 'PENALTY_RUNS',
  OVERS_REVISED: 'OVERS_REVISED',
});

// These change the log itself. Nothing already in the log is ever edited or deleted.
export const REVISION = Object.freeze({
  EVENTS_VOIDED: 'EVENTS_VOIDED',
  EVENTS_REPLACED: 'EVENTS_REPLACED',
});

export const SIDE = Object.freeze({
  BATTING: 'BATTING',
  BOWLING: 'BOWLING',
});

export const DELIVERY_KIND = Object.freeze({
  LEGAL: 'LEGAL',
  WIDE: 'WIDE',
  NO_BALL: 'NO_BALL',
});

export const RUNS_FROM = Object.freeze({
  BAT: 'BAT',
  BYE: 'BYE',
  LEG_BYE: 'LEG_BYE',
});

export const DISMISSAL = Object.freeze({
  BOWLED: 'BOWLED',
  CAUGHT: 'CAUGHT',
  LBW: 'LBW',
  STUMPED: 'STUMPED',
  HIT_WICKET: 'HIT_WICKET',
  RUN_OUT: 'RUN_OUT',
  OBSTRUCTING_FIELD: 'OBSTRUCTING_FIELD',
  HIT_BALL_TWICE: 'HIT_BALL_TWICE',
  RETIRED_OUT: 'RETIRED_OUT',
  TIMED_OUT: 'TIMED_OUT',
});

export const WICKET_END = Object.freeze({
  STRIKER: 'STRIKER',
  BOWLER: 'BOWLER',
});

export const INNINGS_END = Object.freeze({
  TARGET_REACHED: 'TARGET_REACHED',
  ALL_OUT: 'ALL_OUT',
  OVERS_COMPLETE: 'OVERS_COMPLETE',
  NO_BATTERS_LEFT: 'NO_BATTERS_LEFT',
  // Rain or bad light ends the innings here. In a chase, the par score decides the match.
  STOPPED: 'STOPPED',
  ABANDONED: 'ABANDONED',
});

// How the target of a chase was changed: worked out here, or agreed at the ground.
export const REVISED = Object.freeze({ DLS: 'DLS', AGREED: 'AGREED' });
