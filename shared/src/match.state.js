// Works out a whole match from its log: [{ id, seq, innings, event }], in order.
import { REVISION } from './events.js';
import { TOSS_DECISION, MATCH_STATUS } from './fixtures.js';
import { computeInningsFromLog, resolveLog } from './event.log.js';
import { chaseSetup, computeMatchResult } from './match.result.js';
import { ScoringError } from './scoring.engine.js';

const otherSide = (side) => (side === 'home' ? 'away' : 'home');

export const sideBattingFirst = ({ winner, decision }) =>
  decision === TOSS_DECISION.BAT ? winner : otherSide(winner);

// Innings 1 and 2 are the match. A tie can be followed by super overs: innings 3 and 4, then 5 and 6, and so on.
export const MAX_SUPER_OVERS = 5;
export const MAX_INNINGS = 2 + 2 * MAX_SUPER_OVERS;

// One over and two wickets a side. Anyone may bowl it.
export const superOverRules = (rules) => ({
  ...rules, oversPerInnings: 1, maxOversPerBowler: null, lastManStands: false, wicketLimit: 2,
});

const lastInnings = (...logs) => Math.max(2, ...logs.flat().map(({ innings }) => innings));

// match: { rules, toss, sides: { home: [playerId], away: [playerId] } }
// The second innings of each pair appears as soon as the first is over, so its openers can be chosen.
// Innings of a super over also have superOver: 1 for the first one, 2 for the next.
// nextSuperOver: after a tie, the innings that would start one, not in the list until it has begun. Otherwise null.
export function computeMatch({ rules, toss, sides }, log) {
  const logOf = (number) => log.filter((entry) => entry.innings === number);
  const hasBegun = (number) => resolveLog(logOf(number)).length > 0;
  const innings = [];
  let result = null;
  let nextSuperOver = null;

  // Works out one innings, without adding it to the list.
  function play(number, side, round, chase = {}) {
    const setup = {
      rules: round > 0 ? superOverRules(rules) : rules,
      battingLineup: sides[side],
      bowlingLineup: sides[otherSide(side)],
      ...chase,
    };
    return { side, ...(round > 0 && { superOver: round }), ...computeInningsFromLog(setup, logOf(number)) };
  }

  let side = sideBattingFirst(toss);
  for (let round = 0; round <= MAX_SUPER_OVERS; round += 1) {
    const number = innings.length + 1;
    const first = play(number, side, round);
    if (round > 0 && !hasBegun(number)) {
      nextSuperOver = first;
      break;
    }
    innings.push(first);
    const chasing = otherSide(side);
    let outcome = computeMatchResult(first);
    if (first.status === 'COMPLETED' && !outcome) {
      const second = play(number + 1, chasing, round, chaseSetup(first));
      innings.push(second);
      outcome = computeMatchResult(first, second);
    }
    // A super over that is given up leaves the match tied.
    const givenUp = round > 0 && outcome?.type === 'NO_RESULT';
    result = outcome && {
      ...(givenUp ? { type: 'TIE', winner: null, margin: null } : outcome),
      winner: outcome.winner && (outcome.winner === 'FIRST' ? side : chasing),
      ...(round > 0 && { superOver: round }),
      ...(givenUp && { givenUp }),
    };
    if (result?.type !== 'TIE' || givenUp) break;
    // The side that has just batted second bats first in the super over.
    side = chasing;
  }

  for (let number = innings.length + 1; number <= lastInnings(log); number += 1) {
    if (!hasBegun(number)) continue;
    if (number === 2) throw new ScoringError('SECOND_INNINGS_STARTED', 'Undo the second innings before reopening the first');
    throw new ScoringError('SUPER_OVER_STARTED', 'Undo the super over before changing this innings');
  }

  const started = innings.length > 1 || hasBegun(1);
  return {
    status: result ? MATCH_STATUS.COMPLETED : started ? MATCH_STATUS.LIVE : MATCH_STATUS.TOSS,
    innings,
    result,
    nextSuperOver,
  };
}

// Adds entries one at a time, so the log is legal after each of them. Returns the match after the last.
// A ScoringError also carries entryId, the entry that was refused.
export function extendMatch(match, log, added) {
  const entries = [...log];
  let state = null;
  for (const entry of added) {
    entries.push(entry);
    try {
      state = computeMatch(match, entries);
    } catch (error) {
      if (error instanceof ScoringError) error.entryId = entry.id;
      throw error;
    }
  }
  return state ?? computeMatch(match, entries);
}

const VOID_AT_ONCE = 20;

// What to add to one log so the match becomes the one in another log: [{ innings, event }].
// Used when two devices scored apart and one of them is right. Nothing in the log is removed.
export function takeOver(theirs, mine) {
  const activeIn = (log, number) => resolveLog(log.filter((entry) => entry.innings === number));
  let firstDiffers = false;
  const numbers = Array.from({ length: lastInnings(theirs, mine) }, (_, index) => index + 1);
  const plans = numbers.map((innings) => {
    const [wrong, right] = [activeIn(theirs, innings), activeIn(mine, innings)];
    let same = 0;
    while (same < wrong.length && wrong[same].id === right[same]?.id) same += 1;
    // An innings can only stay if those before it are untouched.
    if (firstDiffers) same = 0;
    firstDiffers = same < Math.max(wrong.length, right.length);
    return { innings, extra: wrong.slice(same), missing: right.slice(same) };
  });

  // Taken off from the end, so the match is legal after every entry.
  const voids = [...plans].reverse().flatMap(({ innings, extra }) => {
    const entries = [];
    for (let end = extra.length; end > 0; end -= VOID_AT_ONCE) {
      const targetIds = extra.slice(Math.max(0, end - VOID_AT_ONCE), end).map(({ id }) => id);
      entries.push({ innings, event: { type: REVISION.EVENTS_VOIDED, targetIds } });
    }
    return entries;
  });
  const additions = plans.flatMap(({ innings, missing }) => missing.map(({ id, ...event }) => ({ innings, event })));
  return [...voids, ...additions];
}
