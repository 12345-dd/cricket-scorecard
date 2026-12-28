import { IMPACT } from '@cricket/shared';
import { plural } from '../../lib/format.js';

export const rate = (value, digits = 1) => (value === null ? '–' : value.toFixed(digits));
export const scoreFigure = (score) => (score ? `${score.runs}${score.isOut ? '' : '*'}` : '–');
export const bowlingFigure = (figures) => (figures ? `${figures.wickets}-${figures.runs}` : '–');
export const oversOf = ({ oversText, balls }) => oversText ?? plural(balls, 'ball');

// How each leaderboard reads. figure: the big number. detail: the small print beside a name.
export const BOARD_TEXT = {
  impact: {
    title: 'Most valuable',
    note: `Points: ${IMPACT.RUN} a run, ${IMPACT.WICKET} a wicket, ${IMPACT.FIELDING} a catch, stumping or run out`,
    figure: ({ impact }) => impact,
    detail: ({ batting, bowling, fielding }) =>
      [batting.runs > 0 && plural(batting.runs, 'run'), bowling.wickets > 0 && plural(bowling.wickets, 'wicket'), fielding.dismissals > 0 && `${fielding.dismissals} in the field`].filter(Boolean).join(', '),
  },
  runs: {
    title: 'Most runs',
    figure: ({ batting }) => batting.runs,
    detail: ({ batting }) => `Avg ${rate(batting.average)}, SR ${rate(batting.strikeRate, 0)}`,
  },
  highest: { title: 'Highest score', note: '* means not out', figure: ({ batting }) => scoreFigure(batting.highest), detail: ({ batting }) => `Off ${plural(batting.highest.balls, 'ball')}` },
  sixes: { title: 'Most sixes', figure: ({ batting }) => batting.sixes, detail: ({ batting }) => `And ${plural(batting.fours, 'four')}` },
  strikeRate: { title: 'Fastest scoring', needs: 'faced', figure: ({ batting }) => rate(batting.strikeRate, 0), detail: ({ batting }) => `${batting.runs} off ${plural(batting.balls, 'ball')}` },
  wickets: {
    title: 'Most wickets',
    figure: ({ bowling }) => bowling.wickets,
    detail: ({ bowling }) => `${rate(bowling.average)} runs each`,
  },
  bestBowling: { title: 'Best bowling', note: 'Wickets and runs in one match', figure: ({ bowling }) => bowlingFigure(bowling.best), detail: ({ bowling }) => `In ${plural(bowling.best.balls, 'ball')}` },
  economy: { title: 'Tightest bowling', needs: 'bowled', figure: ({ bowling }) => rate(bowling.economy), detail: ({ bowling }) => `In ${oversOf(bowling)}${bowling.oversText ? ' overs' : ''}` },
  fielding: {
    title: 'Best in the field',
    figure: ({ fielding }) => fielding.dismissals,
    detail: ({ fielding }) =>
      [fielding.catches > 0 && plural(fielding.catches, 'catch', 'catches'), fielding.stumpings > 0 && plural(fielding.stumpings, 'stumping'), fielding.runOuts > 0 && plural(fielding.runOuts, 'run out')].filter(Boolean).join(', '),
  },
};

export const noteFor = (key, fewestBalls) => {
  const { note, needs } = BOARD_TEXT[key];
  return needs ? `At least ${plural(fewestBalls, 'ball')} ${needs}` : note;
};
