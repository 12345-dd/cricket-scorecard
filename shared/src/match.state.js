// Works out a whole match from its log: [{ id, seq, innings, event }], in order.
import { REVISION } from './events.js';
import { TOSS_DECISION, MATCH_STATUS } from './fixtures.js';
import { computeInningsFromLog, resolveLog } from './event.log.js';
import { chaseSetup, computeMatchResult } from './match.result.js';
import { ScoringError } from './scoring.engine.js';

const otherSide = (side) => (side === 'home' ? 'away' : 'home');

export const sideBattingFirst = ({ winner, decision }) =>
  decision === TOSS_DECISION.BAT ? winner : otherSide(winner);

// match: { rules, toss, sides: { home: [playerId], away: [playerId] } }
// The second innings appears as soon as the first is over, so its openers can be chosen.
export function computeMatch({ rules, toss, sides }, log) {
  const first = sideBattingFirst(toss);
  const second = otherSide(first);
  const [firstLog, secondLog] = [1, 2].map((number) => log.filter((entry) => entry.innings === number));

  const firstInnings = computeInningsFromLog(
    { rules, battingLineup: sides[first], bowlingLineup: sides[second] },
    firstLog,
  );
  const innings = [{ side: first, ...firstInnings }];
  let result = computeMatchResult(firstInnings);

  if (firstInnings.status === 'COMPLETED' && !result) {
    const secondInnings = computeInningsFromLog(
      { rules, battingLineup: sides[second], bowlingLineup: sides[first], ...chaseSetup(firstInnings) },
      secondLog,
    );
    innings.push({ side: second, ...secondInnings });
    result = computeMatchResult(firstInnings, secondInnings);
  } else if (resolveLog(secondLog).length > 0) {
    throw new ScoringError('SECOND_INNINGS_STARTED', 'Undo the second innings before reopening the first');
  }

  const started = innings.length > 1 || resolveLog(firstLog).length > 0;
  return {
    status: result ? MATCH_STATUS.COMPLETED : started ? MATCH_STATUS.LIVE : MATCH_STATUS.TOSS,
    innings,
    result: result && {
      ...result,
      winner: result.winner && (result.winner === 'FIRST' ? first : second),
    },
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
  const plans = [1, 2].map((innings) => {
    const [wrong, right] = [activeIn(theirs, innings), activeIn(mine, innings)];
    let same = 0;
    while (same < wrong.length && wrong[same].id === right[same]?.id) same += 1;
    // The second innings can only stay if the first is untouched.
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
