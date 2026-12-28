import { computeMatch, DELIVERY_KIND, DISMISSAL, EVENT, RUNS_FROM } from '@cricket/shared';
import { describe, expect, it, vi } from 'vitest';
import { niceTicks, oversData, raceData } from '../src/features/live/chartData.js';
import { buildCommentary } from '../src/features/live/commentary.js';
import { addUpdate, followMatch } from '../src/features/live/liveMatch.js';
import { csvName, matchCsv } from '../src/features/live/matchCsv.js';
import { buildScorecard } from '../src/features/matches/scorecard.js';

const side = (letter, names = []) => [1, 2, 3, 4].map((number) => ({ id: `${letter}${number}`, name: names[number - 1] ?? `${letter}${number}` }));
const rules = {
  oversPerInnings: 2, ballsPerOver: 6, playersPerSide: 4, maxOversPerBowler: 1, wideRuns: 1, noBallRuns: 1, freeHitOnNoBall: true, rebowlWides: true,
  lastManStands: false, wicketPenaltyRuns: 5, wallZones: [{ id: 'net', label: 'Back net', runs: 2 }],
};
const teams = { home: { id: 'h', name: 'Hill Stars', shortName: 'HS' }, away: { id: 'w', name: 'West, Side', shortName: 'WS' } };
const base = {
  ...teams, number: 4, stage: null, playsOn: null, tournament: { name: 'Cup', venue: '' }, rules,
  toss: { winner: 'home', decision: 'BAT' }, sides: { home: side('h', ['=Asha', 'Dev']), away: side('w') },
};
const bat = (playerId) => ({ type: EVENT.BATTER_IN, playerId });
const bowl = (playerId) => ({ type: EVENT.BOWLER_CHANGED, playerId });
const ball = (runs = 0, extra = {}) => ({ type: EVENT.DELIVERY, runs, ...extra });
const first = [
  bat('h1'), bat('h2'), bowl('w1'),
  ball(4, { boundary: true }), ball(0, { kind: DELIVERY_KIND.WIDE }), ball(1, { kind: DELIVERY_KIND.NO_BALL }), ball(0, { wallZoneId: 'net' }),
  ball(2, { runsFrom: RUNS_FROM.LEG_BYE }), ball(0, { wicket: { kind: DISMISSAL.CAUGHT, fielderId: 'w2' } }), bat('h3'), ball(), ball(),
  bowl('w2'), { type: EVENT.NON_STRIKER_RUN_OUT }, bat('h4'), ball(6, { boundary: true }), ball(0, { wicket: { kind: DISMISSAL.BOWLED } }),
];
const second = [bat('w1'), bat('w2'), bowl('h1'), ball(6, { boundary: true })];
const logOf = (...innings) => {
  let seq = 0;
  return innings.flatMap((events, index) => events.map((event) => ({ id: `e${(seq += 1)}`, seq, innings: index + 1, event })));
};
function played(...innings) {
  const log = logOf(...innings);
  const ids = (key) => base.sides[key].map(({ id }) => id);
  const { result, innings: done } = computeMatch({ rules, toss: base.toss, sides: { home: ids('home'), away: ids('away') } }, log);
  const match = { ...base, result, score: done };
  return { match, parts: buildScorecard(match, log), log };
}

describe('commentary', () => {
  const { match, parts } = played(first);
  const items = buildCommentary(match, parts).toReversed();

  it('tells each ball in plain words, in its place', () => {
    const balls = items.filter(({ type, title }) => ['ball', 'wicket'].includes(type) && title.includes(' to '));
    expect(balls.map(({ place, label, text }) => [place, label, text])).toEqual([
      ['0.1', '4', 'Four!'],
      ['0.2', 'wd', 'Wide'],
      ['0.2', '2nb', 'No-ball, 1 run'],
      ['0.2', '2', 'Back net hit for 2 runs'],
      ['0.3', '2lb', '2 leg byes'],
      ['0.4', 'W', 'Dev is out, c w2 b w1, for 2 (3).'],
      ['0.5', '0', 'No run'],
      ['0.6', '0', 'No run'],
      ['1.1', '6', 'Six!'],
      ['1.2', 'W', '=Asha is out, b w2, for 11 (4).'],
    ]);
  });

  it('includes wickets between balls, in order', () => {
    const wickets = items.filter(({ type }) => type === 'wicket');
    expect(wickets.map(({ text }) => text.split(' is out')[0])).toEqual(['Dev', 'h3', '=Asha']);
    expect(wickets[1]).toMatchObject({ title: 'Wicket', place: '1.0', text: 'h3 is out, run out (w2), for 0 (2)' });
  });

  it('marks overs, the break, the target and the result', () => {
    expect(items.find(({ type }) => type === 'over')).toMatchObject({ title: 'End of over 1', text: '11 runs, 1 wicket, w1', score: '6/1' });
    expect(items.at(-1)).toMatchObject({ title: 'HS finish on 2/3 (1.2)', text: 'All out. West, Side need 3 to win' });
    const done = played(first, second);
    const [last, before, six, start] = buildCommentary(done.match, done.parts);
    expect(last.title).toBe('West, Side won by 3 wickets');
    expect(before.text).toBe('Target reached');
    expect(six).toMatchObject({ place: '0.1', score: '6/0' });
    expect(start).toMatchObject({ title: 'West, Side are batting', text: 'They need 3 to win' });
  });

  it('gives every item its own key', () => {
    expect(new Set(items.map(({ key }) => key)).size).toBe(items.length);
  });

  it('notices fifties', () => {
    const wide = { ...rules, oversPerInnings: 3, maxOversPerBowler: 3, wicketPenaltyRuns: 0 };
    const events = [bat('h1'), bat('h2'), bowl('w1'), ...Array.from({ length: 6 }, () => ball(6, { boundary: true })), bowl('w2'), ball(1), ...Array.from({ length: 5 }, () => ball(6, { boundary: true }))];
    const match50 = { ...base, rules: wide, result: null, score: [] };
    const marks = buildCommentary(match50, buildScorecard(match50, logOf(events))).filter(({ mark }) => mark).map(({ mark }) => mark);
    expect(marks).toEqual(['=Asha reaches 50. 50 up for HS']);
  });
});

describe('chart data', () => {
  const { parts } = played(first, second);

  it('gives the score after each legal ball, with wickets', () => {
    const rows = raceData(parts[0], 6);
    expect(rows.map((row) => row.first)).toEqual([0, 7, 9, 11, 6, 6, 6, 7, 2]);
    expect(rows.map((row) => row.second)).toEqual([0, 6, ...Array(7).fill(undefined)]);
    expect(rows.map((row) => row.firstWickets ?? 0)).toEqual([0, 0, 0, 0, 1, 0, 1, 0, 1]);
    expect(rows[7].over).toBe('1.1');
  });

  it('gives each over’s runs side by side', () => {
    expect(oversData(parts[0])).toMatchObject([{ over: 1, first: 11, firstWickets: 1, second: 6 }, { over: 2, first: 6, second: undefined }]);
    expect(oversData(played([bat('h1')]).parts[0])).toEqual([]);
  });

  it('picks round numbers for an axis', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(23)).toEqual([0, 10, 20, 30]);
    expect(niceTicks(187)).toEqual([0, 50, 100, 150, 200]);
  });
});

describe('the CSV file', () => {
  const { match, parts } = played(first, second);
  const lines = matchCsv(match, parts).split('\r\n');

  it('has the scorecards, the fall of wickets and every ball', () => {
    expect(lines.slice(0, 5)).toEqual(['Match,"Hill Stars v West, Side"', 'Tournament,"Cup, Match 4"', 'Venue,', 'Day,Day not set', 'Result,"West, Side won by 3 wickets"']);
    expect(lines).toContain('"West, Side bowling"');
    expect(lines).toContain('1,Dev,6,0.4');
    expect(lines).toContain("0.4,w1,Dev,Caught,0,Dev,6,1");
    expect(lines.filter((line) => line === 'Ball by ball')).toHaveLength(2);
  });

  it('never lets a name run as a formula', () => {
    expect(lines.some((line) => line.startsWith("'=Asha,b w2,11,"))).toBe(true);
    expect(lines.join('\n')).not.toMatch(/(^|,)"?[=+@]/m);
  });

  it('is named after the match', () => {
    expect(csvName(match)).toBe('hs-v-ws-match-4.csv');
    expect(csvName({ ...match, stage: 'FINAL', home: { shortName: 'पुणे' } })).toMatch(/^.+-v-ws-final\.csv$/);
  });
});

describe('following a match', () => {
  const entry = (seq) => ({ id: `e${seq}`, seq, innings: 1, event: {} });
  const upTo = (last) => Array.from({ length: last }, (_, i) => entry(i + 1));
  const news = (...seqs) => ({ entries: seqs.map(entry), status: 'LIVE', lastSeq: seqs.at(-1), result: null, score: [] });
  const settle = () => vi.waitFor(() => {}, { timeout: 50 }).then(() => new Promise((resolve) => { setTimeout(resolve, 5); }));

  function setUp(replies) {
    const handlers = {};
    const seen = [];
    const socket = {
      connected: true, on: (name, handler) => { handlers[name] = handler; }, connect: vi.fn(), disconnect: vi.fn(),
      timeout: () => ({ emitWithAck: async () => ({ ok: true }) }),
    };
    const fetchMatch = vi.fn(async () => {
      const reply = replies.length > 1 ? replies.shift() : replies[0];
      if (reply instanceof Error) throw reply;
      return typeof reply === 'number' ? { match: { id: 'm' }, log: upTo(reply) } : reply;
    });
    const follower = followMatch({ matchId: 'm', fetchMatch, socket, retryMs: 5, onChange: (state) => seen.push(state) });
    return { handlers, seen, socket, fetchMatch, follower, last: () => seen.at(-1) };
  }

  it('adds only what is new', () => {
    const now = { match: {}, log: upTo(3) };
    expect(addUpdate(now, news(3, 4)).log).toHaveLength(4);
    expect(addUpdate(now, news(2, 3))).toEqual(now);
    expect(addUpdate(now, news(5))).toBeNull();
  });

  it('adds balls as they come, and loads again after a gap', async () => {
    const { handlers, fetchMatch, last } = setUp([2, 5]);
    handlers.connect();
    await settle();
    expect(last()).toMatchObject({ isConnected: true, error: null });
    handlers['match:entries'](news(3));
    expect(last().log).toHaveLength(3);
    expect(fetchMatch).toHaveBeenCalledTimes(1);
    handlers['match:entries'](news(5));
    await settle();
    expect(last().log).toHaveLength(5);
  });

  it('keeps balls that arrive while loading', async () => {
    let answer;
    const { handlers, last } = setUp([2]);
    const slow = setUp([2]);
    slow.fetchMatch.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
    slow.handlers.connect();
    await settle();
    slow.handlers['match:entries'](news(3));
    answer({ match: {}, log: upTo(2) });
    await settle();
    expect(slow.last().log).toHaveLength(3);
    handlers.connect_error();
    await settle();
    expect(last()).toMatchObject({ isConnected: false });
    expect(last().log).toHaveLength(2);
  });

  it('tries again after a lost connection, but not when the match is gone', async () => {
    const lost = setUp([Object.assign(new Error('x'), { status: 0 }), 1]);
    lost.handlers.connect();
    await vi.waitFor(() => expect(lost.last().log).toHaveLength(1));
    expect(lost.last().error).toBeNull();
    const gone = setUp([1, Object.assign(new Error('gone'), { status: 404 })]);
    gone.handlers.connect();
    await settle();
    gone.handlers['match:changed']();
    await settle();
    expect(gone.last()).toMatchObject({ match: null, error: { message: 'gone' } });
    expect(gone.fetchMatch).toHaveBeenCalledTimes(2);
    gone.follower.close();
    expect(gone.socket.disconnect).toHaveBeenCalled();
  });
});
