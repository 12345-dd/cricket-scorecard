import { stageLabel } from '@cricket/shared';
import { matchTime } from '../../lib/format.js';
import { extrasText } from '../matches/scorecard.js';
import { otherSide, resultText, scoreText } from '../matches/score.js';
import { describeBall } from '../scoring/ball.js';

// Names come from people, and spreadsheets run text that starts like a formula. A leading ' keeps it as text.
function cell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const round = (value) => (value === null ? null : Number(value.toFixed(2)));

function inningsRows(match, innings) {
  const team = match[innings.side].name;
  const nameOf = (id) => [...match.sides.home, ...match.sides.away].find((player) => player.id === id)?.name;
  const extras = extrasText(innings);
  let legalBalls = 0;
  const balls = innings.overs.flatMap((over) =>
    over.balls.map((ball) => {
      const place = `${over.number - 1}.${legalBalls - (over.number - 1) * innings.ballsPerOver + 1}`;
      legalBalls = ball.legalBallsAfter;
      return [place, nameOf(ball.bowlerId), nameOf(ball.strikerId), describeBall(ball), ball.total, ball.playerOutId && nameOf(ball.playerOutId), ball.totalAfter, ball.wicketsAfter];
    }),
  );
  return [
    [],
    [`${team} batting${innings.superOver ? `, super over ${innings.superOver}` : ''}`],
    ['Batter', 'How out', 'Runs', 'Balls', '4s', '6s', 'Strike rate'],
    ...innings.batting.map((row) => [row.player.name, row.howOut, ...(row.waiting ? [] : [row.runs, row.balls, row.fours, row.sixes, round(row.strikeRate)])]),
    ['Extras', extras, innings.extras.total],
    ['Total', `${innings.wickets} wickets, ${innings.oversText} overs`, innings.runs],
    [],
    [`${match[otherSide(innings.side)].name} bowling`],
    ['Bowler', 'Overs', 'Maidens', 'Runs', 'Wickets', 'Runs an over', 'Wides', 'No-balls'],
    ...innings.bowling.map((row) => [row.player.name, row.oversText, row.maidens, row.runs, row.wickets, round(row.economy), row.wides, row.noBalls]),
    [],
    ['Fall of wickets'],
    ['Wicket', 'Batter', 'Score', 'Overs'],
    ...innings.fallOfWickets.map((fall) => [fall.wicket, nameOf(fall.playerId), fall.runs, fall.oversText]),
    [],
    ['Ball by ball'],
    ['Ball', 'Bowler', 'Batter', 'What happened', 'Runs', 'Out', 'Score', 'Wickets'],
    ...balls,
  ];
}

// The whole match for a spreadsheet: scorecards, fall of wickets and every ball.
export function matchCsv(match, parts) {
  const rows = [
    ['Match', `${match.home.name} v ${match.away.name}`],
    ['Tournament', [match.tournament.name, match.stage ? stageLabel(match.stage) : `Match ${match.number}`].join(', ')],
    ['Venue', match.tournament.venue],
    ['Day', matchTime(match)],
    ['Result', match.result ? resultText(match.result, match) : `Still playing, ${match.score.map((one) => `${match[one.side].shortName} ${scoreText(one)}`).join(', ')}`],
    ...parts.flat().filter(({ started }) => started).flatMap((innings) => inningsRows(match, innings)),
  ];
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

const slug = (text) => text.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
export const csvName = ({ home, away, stage, number }) =>
  `${[home.shortName, 'v', away.shortName, stage ? stageLabel(stage) : `match-${number}`].map(slug).filter(Boolean).join('-').toLowerCase()}.csv`;

export function downloadCsv(name, text) {
  // The mark at the start tells Excel the file is UTF-8, so names in any script open correctly.
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
