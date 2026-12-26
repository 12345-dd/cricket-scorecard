import { DELIVERY_KIND, EVENT, RULES_PRESETS, RUNS_FROM } from '@cricket/shared';

const side = (prefix, size) => Array.from({ length: size }, (_, i) => `${prefix}${i + 1}`);

export function setupWith({ rules = {}, target = null, batting, bowling } = {}) {
  const merged = { ...RULES_PRESETS.ICC_T20, ...rules };
  return {
    rules: merged,
    battingLineup: side('bat', batting ?? merged.playersPerSide),
    bowlingLineup: side('bowl', bowling ?? merged.playersPerSide),
    target,
  };
}

export const batter = (playerId) => ({ type: EVENT.BATTER_IN, playerId });
export const bowler = (playerId) => ({ type: EVENT.BOWLER_CHANGED, playerId });
export const retire = (playerId, out) => ({ type: EVENT.BATTER_RETIRED, playerId, out });
export const swap = { type: EVENT.STRIKE_SWAPPED };
export const ball = (runs = 0, extra = {}) => ({ type: EVENT.DELIVERY, runs, ...extra });
export const four = ball(4, { boundary: true });
export const six = ball(6, { boundary: true });
export const wide = (runs = 0, extra = {}) => ball(runs, { kind: DELIVERY_KIND.WIDE, ...extra });
export const noBall = (runs = 0, extra = {}) =>
  ball(runs, { kind: DELIVERY_KIND.NO_BALL, ...extra });
export const bye = (runs) => ball(runs, { runsFrom: RUNS_FROM.BYE });
export const legBye = (runs) => ball(runs, { runsFrom: RUNS_FROM.LEG_BYE });
export const wicket = (kind, extra = {}) => ball(0, { wicket: { kind, ...extra } });
export const runOut = (playerOutId, end, runs = 0) =>
  ball(runs, { wicket: { kind: 'RUN_OUT', playerOutId, end } });
export const dots = (count) => Array.from({ length: count }, () => ball());

export const opening = [batter('bat1'), batter('bat2'), bowler('bowl1')];
