import { DELIVERY_KIND, EVENT, RUNS_FROM } from '@cricket/shared';
import { plural } from '../../lib/format.js';

const { LEGAL, WIDE, NO_BALL } = DELIVERY_KIND;
const { BAT, BYE, LEG_BYE } = RUNS_FROM;

// What the next run key means. Tapping Wide, No-ball, Bye, Leg bye or a wall changes it.
export const PLAIN = Object.freeze({ kind: LEGAL, runsFrom: BAT, wallZoneId: null });

export function toggleKind(mode, kind) {
  if (mode.kind === kind) return { ...mode, kind: LEGAL };
  return kind === WIDE ? { ...PLAIN, kind } : { ...mode, kind };
}

export const toggleRunsFrom = (mode, runsFrom) => ({
  kind: mode.kind === WIDE ? LEGAL : mode.kind,
  runsFrom: mode.runsFrom === runsFrom ? BAT : runsFrom,
  wallZoneId: null,
});

export const withWall = (mode, wallZoneId) => ({
  kind: mode.kind === WIDE ? LEGAL : mode.kind,
  runsFrom: BAT,
  wallZoneId,
});

export const RUN_KEYS = [
  { label: '0', runs: 0 },
  { label: '1', runs: 1 },
  { label: '2', runs: 2 },
  { label: '3', runs: 3 },
  { label: '4', runs: 4, boundary: true },
  { label: '6', runs: 6, boundary: true },
  { label: '5', runs: 5 },
  { label: 'Ran 4', runs: 4 },
];

export function isKeyAllowed({ runs, boundary = false }, mode, { lastManStanding }) {
  if (lastManStanding && runs % 2 === 1) return false;
  if (runs === 6 && (mode.kind === WIDE || mode.runsFrom !== BAT)) return false;
  return !(boundary && mode.wallZoneId);
}

const penaltyFor = (kind, rules) => (kind === WIDE ? rules.wideRuns : kind === NO_BALL ? rules.noBallRuns : 0);

// The match ends the moment the target is reached, so runs taken after that do not count.
// A boundary counts in full, unless the wide or no-ball itself had already won the match.
function endAtTarget(ball, rules, { runsNeeded, lastManStanding }) {
  if (runsNeeded === null || runsNeeded === undefined || lastManStanding) return ball;
  const needed = runsNeeded - penaltyFor(ball.kind, rules);
  if (needed <= 0) return { ...ball, runs: 0, boundary: false, runsFrom: BAT, wallZoneId: null, wicket: null };
  if (ball.boundary || ball.wallZoneId || ball.runs < needed) return ball;
  return { ...ball, runs: needed, wicket: null };
}

// innings: the snapshot before this ball, or null when correcting an old ball.
export function makeBall(mode, { runs = 0, boundary = false, wicket = null }, rules, innings = null) {
  const ball = { type: EVENT.DELIVERY, ...mode, runs, boundary, wicket };
  return innings ? endAtTarget(ball, rules, innings) : ball;
}

const SUFFIX = { [BYE]: 'b', [LEG_BYE]: 'lb' };

// Short text for a plate. ball: from an innings snapshot.
export function ballLabel({ kind, runs, runsFrom, total, wicket }) {
  if (wicket) return 'W';
  if (kind === WIDE) return runs > 0 ? `${total}wd` : 'wd';
  if (kind === NO_BALL) return runs > 0 || total > 1 ? `${total}nb` : 'nb';
  return `${total}${runs > 0 ? (SUFFIX[runsFrom] ?? '') : ''}`;
}

// Colours of a ball that stands out, by its label. Others take the colour of the place they are in.
export const BALL_TONES = { W: 'bg-red-600 text-white', 4: 'bg-highlight-400 text-ink-950', 6: 'bg-highlight-400 text-ink-950' };

export const DISMISSAL_LABELS = {
  BOWLED: 'Bowled',
  CAUGHT: 'Caught',
  LBW: 'LBW',
  RUN_OUT: 'Run out',
  STUMPED: 'Stumped',
  HIT_WICKET: 'Hit wicket',
  OBSTRUCTING_FIELD: 'Obstructing',
  HIT_BALL_TWICE: 'Hit ball twice',
};

export function describeBall({ kind, runsFrom, total, wicket }) {
  const source = { [WIDE]: 'Wide', [NO_BALL]: 'No-ball' }[kind] ?? { [BYE]: 'Byes', [LEG_BYE]: 'Leg byes' }[runsFrom];
  return [wicket && DISMISSAL_LABELS[wicket], source, (total > 0 || !wicket) && plural(total, 'run')].filter(Boolean).join(', ');
}
