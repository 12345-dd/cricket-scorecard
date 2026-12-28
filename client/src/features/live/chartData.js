import { formatOvers } from '@cricket/shared';

// How both innings grew: [{ ball, over, first, second, firstWickets, secondWickets }], one for each legal ball.
// A chart line stops where its innings has got to. innings: the two innings of the match, from buildScorecard.
export function raceData(innings, ballsPerOver) {
  const rows = [];
  const rowAt = (ball) => (rows[ball] ??= { ball, over: formatOvers(ball, ballsPerOver) });
  innings.forEach(({ overs = [], fallOfWickets = [] }, index) => {
    const name = index === 0 ? 'first' : 'second';
    const balls = overs.flatMap((over) => over.balls);
    if (balls.length === 0) return;
    rowAt(0)[name] = 0;
    // A wide changes the score without a new legal ball, so the last score at each ball stays.
    for (const { legalBallsAfter, totalAfter } of balls) rowAt(legalBallsAfter)[name] = totalAfter;
    for (const { legalBalls } of fallOfWickets) {
      const row = rows[legalBalls];
      if (row) row[`${name}Wickets`] = (row[`${name}Wickets`] ?? 0) + 1;
    }
  });
  return rows;
}

// Runs in each over: [{ over, first, second, firstWickets, secondWickets, firstTotal, secondTotal }].
export function oversData(innings) {
  const [first, second] = innings.map(({ overs = [] }) => overs);
  return Array.from({ length: Math.max(first.length, second.length) }, (_, index) => ({
    over: index + 1,
    first: first[index]?.runs,
    firstWickets: first[index]?.wickets ?? 0,
    firstTotal: first[index]?.totalAfter,
    second: second[index]?.runs,
    secondWickets: second[index]?.wickets ?? 0,
    secondTotal: second[index]?.totalAfter,
  }));
}

// Round numbers for an axis from 0: about four steps that cover the highest value.
export function niceTicks(highest, steps = 4) {
  const rough = Math.max(1, highest) / steps;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].find((size) => size * unit >= rough) * unit);
  return Array.from({ length: Math.ceil(Math.max(1, highest) / step) + 1 }, (_, index) => index * step);
}
