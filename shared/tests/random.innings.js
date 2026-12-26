import { applyEvent, createInnings, toSnapshot } from '@cricket/shared';
import { ball, batter, bowler, noBall, setupWith, wicket, wide } from './helpers.js';

// Small seeded generator so a failure can be reproduced.
function randomFrom(seed) {
  let x = seed;
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((x / 2 ** 32) * n);
  };
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

export function randomInnings(seed, rules = {}, chase = { from: 60, spread: 80 }) {
  const pick = randomFrom(seed);
  const target = seed % 2 ? chase.from + pick(chase.spread) : null;
  const setup = setupWith({ rules, target });
  const { battingLineup, bowlingLineup } = setup;
  const walls = [null, null, ...setup.rules.wallZones];
  const events = [];
  // Frozen, so changing an earlier state throws.
  let state = deepFreeze(createInnings(setup));
  const add = (event) => {
    const withId = { ...event, id: `e${events.length}` };
    state = deepFreeze(applyEvent(state, withId));
    events.push(withId);
  };
  let nextBatter = 0;

  while (!state.endReason) {
    const vacancy = !state.strikerId || !state.nonStrikerId;
    if (vacancy && nextBatter < battingLineup.length) {
      add(batter(battingLineup[nextBatter++]));
      continue;
    }
    if (!state.bowlerId) {
      add(bowler(bowlingLineup[state.overs.length % 5]));
      continue;
    }
    // With one batter left, only even runs are allowed.
    const step = vacancy ? 2 : 1;
    const run = (max) => pick(Math.floor(max / step) + 1) * step;
    const roll = pick(20);
    if (roll === 0) add(wide(run(2)));
    else if (roll === 1) {
      add(noBall(run(4), { runsFrom: ['BAT', 'BYE', 'LEG_BYE'][pick(3)] }));
    } else if (roll === 2) {
      const out = vacancy || pick(2) ? state.strikerId : state.nonStrikerId;
      add(ball(run(2), {
        wicket: { kind: 'RUN_OUT', playerOutId: out, end: pick(2) ? 'STRIKER' : 'BOWLER' },
      }));
    } else if (roll === 3 && !state.freeHit) add(wicket('CAUGHT'));
    else if (roll === 4 && !vacancy && pick(8) === 0) add({ type: 'NON_STRIKER_RUN_OUT' });
    else if (roll === 5 && pick(4) === 0) {
      add({ type: 'PENALTY_RUNS', awardedTo: pick(2) ? 'BATTING' : 'BOWLING', runs: 5 });
    } else {
      const runsFrom = ['BAT', 'BAT', 'BYE', 'LEG_BYE'][pick(4)];
      const zone = runsFrom === 'BAT' ? walls[pick(walls.length)] : null;
      const wallZoneId = zone && zone.runs % step === 0 ? zone.id : null;
      add(ball(run(6), { runsFrom, wallZoneId }));
    }
  }
  return { setup, events, live: toSnapshot(state) };
}
