import { INNINGS_END } from './events.js';
import { computeMatchResult, finalFirstTotal } from './match.result.js';

const BOWLED_OUT = new Set([INNINGS_END.ALL_OUT, INNINGS_END.NO_BATTERS_LEFT]);

// A side that is bowled out is treated as having used its full overs.
function oversForRate({ endReason, legalBalls, ballsRemaining, ballsPerOver }) {
  const balls = BOWLED_OUT.has(endReason) ? legalBalls + ballsRemaining : legalBalls;
  return balls / ballsPerOver;
}

// When the target was revised, the first side is given the par score, over the overs the second side had.
// If rain ended the chase, that is the overs it faced. This is the ICC's rule.
function parInnings(second, runs) {
  const { endReason, legalBalls, ballsRemaining, ballsPerOver } = second;
  const balls = endReason === INNINGS_END.STOPPED ? legalBalls : legalBalls + ballsRemaining;
  return { runs, overs: balls / ballsPerOver };
}

const rate = (runs, overs) => (overs > 0 ? runs / overs : 0);

// matches: [{ firstTeamId, secondTeamId, first, second }], where first and second are
// InningsSnapshots in batting order. Unfinished and abandoned matches are ignored.
export function computeNetRunRate(teamId, matches) {
  let runsFor = 0;
  let oversFaced = 0;
  let runsAgainst = 0;
  let oversBowled = 0;

  for (const { firstTeamId, secondTeamId, first, second } of matches) {
    if (teamId !== firstTeamId && teamId !== secondTeamId) continue;
    const result = computeMatchResult(first, second);
    if (!result || result.type === 'NO_RESULT') continue;

    const total = finalFirstTotal(first, second);
    const firstInnings = second.revised ? parInnings(second, total) : { runs: total, overs: oversForRate(first) };
    const secondInnings = { runs: second.runs, overs: oversForRate(second) };
    const [own, other] =
      teamId === firstTeamId ? [firstInnings, secondInnings] : [secondInnings, firstInnings];

    runsFor += own.runs;
    oversFaced += own.overs;
    runsAgainst += other.runs;
    oversBowled += other.overs;
  }
  return rate(runsFor, oversFaced) - rate(runsAgainst, oversBowled);
}
