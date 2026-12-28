import { pairKey, roundRobin } from './fixtures.js';

// LEAGUE: the top of the table wins. LEAGUE_PLAYOFFS: the best teams play on for the title. KNOCKOUT: lose once and you are out.
export const FORMAT = Object.freeze({ LEAGUE: 'LEAGUE', LEAGUE_PLAYOFFS: 'LEAGUE_PLAYOFFS', KNOCKOUT: 'KNOCKOUT' });
export const PLAYOFFS = Object.freeze({ FINAL: 'FINAL', SEMIS: 'SEMIS', QUALIFIERS: 'QUALIFIERS' });
export const MAX_MEETINGS = 4;
export const MAX_TEAMS = 32;

// teams: how many are expected, for planning. The fixtures use the teams that are really there.
// leagueMatches: a limit on the league matches in total, or null for no limit.
export const DEFAULT_FORMAT = Object.freeze({
  type: FORMAT.LEAGUE, teams: 6, meetings: 1, leagueMatches: null, playoffs: PLAYOFFS.SEMIS,
});

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const fewestLeagueMatches = (teamCount) => Math.ceil(teamCount / 2);
export const mostLeagueMatches = (teamCount, meetings) => (meetings * teamCount * (teamCount - 1)) / 2;

export function leagueMatchCount({ type, meetings, leagueMatches }, teamCount) {
  if (type === FORMAT.KNOCKOUT || teamCount < 2) return 0;
  const most = mostLeagueMatches(teamCount, meetings);
  // Every team plays at least once.
  return leagueMatches === null ? most : Math.min(most, Math.max(leagueMatches, fewestLeagueMatches(teamCount)));
}

// The first meeting's key is the plain pair, as it is in fixtures made before teams could meet twice.
const meetingKey = (home, away, leg) => `${pairKey(home, away)}${leg > 0 ? `#${leg + 1}` : ''}`;

// The league matches still to be made: [{ homeId, awayId, key }], in playing order.
// existingKeys: the keys of the league matches there already.
export function missingLeagueMatches(format, teamIds, existingKeys = []) {
  const made = new Set(existingKeys);
  const wanted = leagueMatchCount(format, teamIds.length) - made.size;
  if (wanted <= 0) return [];

  const round = roundRobin(teamIds);
  const open = Array.from({ length: format.meetings }, (_, leg) =>
    // Teams swap home and away each time they meet.
    round.map(([a, b]) => ({ homeId: leg % 2 ? b : a, awayId: leg % 2 ? a : b, key: meetingKey(a, b, leg) })),
  ).flat().filter(({ key }) => !made.has(key));
  if (wanted >= open.length) return open;

  // Not everyone can meet, so keep the number of matches each team plays as even as possible.
  const played = new Map(teamIds.map((id) => [id, 0]));
  const add = (id) => played.has(id) && played.set(id, played.get(id) + 1);
  for (const key of made) key.split('#')[0].split(':').forEach(add);
  const load = ({ homeId, awayId }) => {
    const both = [played.get(homeId), played.get(awayId)];
    return Math.max(...both) * 1000 + Math.min(...both);
  };
  return Array.from({ length: wanted }, () => {
    const best = open.reduce((least, match) => (load(match) < load(least) ? match : least));
    open.splice(open.indexOf(best), 1);
    [best.homeId, best.awayId].forEach(add);
    return best;
  });
}

export const FINAL_STAGE = 'FINAL';
const STAGE_NAMES = { FINAL: 'Final', ELIM: 'Eliminator' };
const STAGE_KINDS = { SF: 'Semi-final', QF: 'Quarter-final', Q: 'Qualifier' };

// The name of a playoff or knockout match, from its key: SF1, FINAL, or R16-3.
export function stageLabel(key) {
  if (STAGE_NAMES[key]) return STAGE_NAMES[key];
  const [, size, match] = key.match(/^R(\d+)-(\d+)$/) ?? [];
  if (size) return `Round of ${size}, match ${match}`;
  return `${STAGE_KINDS[key.replace(/\d+$/, '')]} ${key.match(/\d+$/)[0]}`;
}

const seed = (place) => ({ seed: place });
const winnerOf = (key) => ({ winnerOf: key });
const loserOf = (key) => ({ loserOf: key });
const node = (key, round, home, away) => ({ key, round, home, away });

const PLAYOFF_NODES = {
  FINAL: [node('FINAL', 1, seed(1), seed(2))],
  SEMIS: [node('SF1', 1, seed(1), seed(4)), node('SF2', 1, seed(2), seed(3)), node('FINAL', 2, winnerOf('SF1'), winnerOf('SF2'))],
  // The top two get a second chance.
  QUALIFIERS: [
    node('Q1', 1, seed(1), seed(2)), node('ELIM', 1, seed(3), seed(4)),
    node('Q2', 2, loserOf('Q1'), winnerOf('ELIM')), node('FINAL', 3, winnerOf('Q1'), winnerOf('Q2')),
  ],
};

const roundKey = (size, match) => (size === 2 ? 'FINAL' : size === 4 ? `SF${match}` : size === 8 ? `QF${match}` : `R${size}-${match}`);

// With no neat number of teams, the first ones drawn skip the first round.
function knockoutNodes(teamCount) {
  // 1, 2 becomes 1, 4, 2, 3 and so on, so the first two drawn can only meet in the final.
  let order = [1];
  while (order.length < teamCount) order = order.flatMap((place) => [place, order.length * 2 + 1 - place]);

  let entries = order.map((place) => (place <= teamCount ? seed(place) : null));
  const nodes = [];
  for (let round = 1; entries.length > 1; round += 1) {
    const size = entries.length;
    let match = 0;
    entries = Array.from({ length: size / 2 }, (_, index) => {
      const [home, away] = [entries[index * 2], entries[index * 2 + 1]];
      if (!home || !away) return home ?? away;
      match += 1;
      const key = roundKey(size, match);
      nodes.push(node(key, round, home, away));
      return winnerOf(key);
    });
  }
  return nodes;
}

// The matches that decide the title, in playing order: [{ key, round, home, away }].
// home and away say who plays: { seed: 1 }, { winnerOf: 'SF1' } or { loserOf: 'Q1' }. Empty for a plain league.
export function bracketFor({ type, playoffs }, teamCount) {
  if (type === FORMAT.LEAGUE || teamCount < 2) return [];
  if (type === FORMAT.KNOCKOUT) return knockoutNodes(teamCount);
  return PLAYOFF_NODES[teamCount < 4 ? PLAYOFFS.FINAL : playoffs];
}

// Fills in the teams as far as they are known. seeds: team ids, best placed (or first drawn) first, or null.
// matches: Map of key to { homeId, awayId, started, winnerId }, winnerId being null until decided.
// Adds homeId, awayId, winnerId and loserId to each node, null when not known.
export function resolveBracket(nodes, seeds, matches) {
  const done = new Map();
  const teamFor = (from) => {
    if (from.seed) return seeds?.[from.seed - 1] ?? null;
    return from.winnerOf ? done.get(from.winnerOf).winnerId : done.get(from.loserOf).loserId;
  };
  return nodes.map((item) => {
    const match = matches.get(item.key);
    // A match that has begun keeps its teams, even if an earlier score is corrected.
    const [homeId, awayId] = match?.started ? [match.homeId, match.awayId] : [teamFor(item.home), teamFor(item.away)];
    const winnerId = (match?.started && match.winnerId) || null;
    const resolved = { ...item, homeId, awayId, winnerId, loserId: winnerId && (winnerId === homeId ? awayId : homeId) };
    done.set(item.key, resolved);
    return resolved;
  });
}

const PLACES = ['1st', '2nd', '3rd', '4th'];
// Who will play, before the team is known.
export function placeText({ seed: place, winnerOf: won, loserOf: lost }) {
  if (place) return `${PLACES[place - 1] ?? `${place}th`} in the table`;
  return won ? `Winner of ${stageLabel(won)}` : `Loser of ${stageLabel(lost)}`;
}

// How many matches the format makes: { league, playoffs, total, perTeam: [fewest, most] league matches }.
export function formatPlan(format, teamCount) {
  const league = leagueMatchCount(format, teamCount);
  const playoffs = bracketFor(format, teamCount).length;
  const each = teamCount > 0 ? (league * 2) / teamCount : 0;
  return { league, playoffs, total: league + playoffs, perTeam: [Math.floor(each), Math.ceil(each)] };
}

export const meetingsText = (meetings) => (meetings === 1 ? 'once' : meetings === 2 ? 'twice' : `${meetings} times`);

const PLAYOFF_LINES = {
  FINAL: [{ key: 'final', title: 'Final', text: 'The top 2 in the table play for the title' }],
  SEMIS: [
    { key: 'semis', title: 'Semi-finals', text: 'The top 4 go through: 1st plays 4th, 2nd plays 3rd' },
    { key: 'final', title: 'Final', text: 'The two semi-final winners play for the title' },
  ],
  QUALIFIERS: [
    { key: 'q1', title: 'Qualifier 1', text: '1st plays 2nd. The winner goes straight to the final' },
    { key: 'elim', title: 'Eliminator', text: '3rd plays 4th. The loser is out' },
    { key: 'q2', title: 'Qualifier 2', text: 'The Qualifier 1 loser plays the Eliminator winner' },
    { key: 'final', title: 'Final', text: 'The two qualifier winners play for the title' },
  ],
};

// How the title is won, in plain words: [{ key, title, text }].
export function formatLines(format, teamCount) {
  const { type, meetings } = format;
  const { league, total, perTeam: [fewest, most] } = formatPlan(format, teamCount);
  if (type === FORMAT.KNOCKOUT) {
    return [
      { key: 'draw', title: 'The draw', text: `${count(teamCount, 'team')}, drawn at random. ${count(total, 'match', 'matches')} in all` },
      { key: 'out', title: 'Lose once and you’re out', text: 'Winners go through, all the way to the final' },
      { key: 'final', title: 'Final', text: 'The winner takes the title' },
      { key: 'tie', title: 'If it’s tied', text: 'A super over decides. Still level? The team drawn first goes through' },
    ];
  }
  const everyone = league === mostLeagueMatches(teamCount, meetings);
  const each = fewest === most ? `${most} each` : `${fewest} or ${most} each`;
  const lines = [
    {
      key: 'league',
      title: 'League',
      text: `${everyone ? `Every team plays the others ${meetingsText(meetings)}` : 'Teams play a set number of matches'}. ${count(league, 'match', 'matches')}, ${each}`,
    },
  ];
  if (type === FORMAT.LEAGUE) {
    return [...lines, { key: 'final', title: 'Champion', text: 'Top of the table after the last match wins the title' }];
  }
  return [
    ...lines,
    ...PLAYOFF_LINES[teamCount < 4 ? PLAYOFFS.FINAL : format.playoffs],
    { key: 'tie', title: 'If a playoff is tied', text: 'A super over decides. Still level? The team placed higher goes through' },
  ];
}
