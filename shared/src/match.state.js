// Works out a whole match from its log: [{ id, seq, innings, event }], in order.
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
