// SCHEDULED: no toss yet. TOSS: toss and sides are in, no ball bowled. LIVE: being scored.
export const MATCH_STATUS = Object.freeze({
  SCHEDULED: 'SCHEDULED',
  TOSS: 'TOSS',
  LIVE: 'LIVE',
  COMPLETED: 'COMPLETED',
});

export const TOSS_DECISION = Object.freeze({ BAT: 'BAT', BOWL: 'BOWL' });

// The same for A v B and B v A.
export const pairKey = (a, b) => [a, b].sort().join(':');

// Every team plays every other once. Goes round by round, so nobody waits long between matches.
export function roundRobin(teamIds) {
  // With an odd number, the team drawn against null rests that round.
  let circle = teamIds.length % 2 === 0 ? [...teamIds] : [...teamIds, null];
  const pairs = [];
  for (let round = 1; round < circle.length; round += 1) {
    for (let i = 0; i < circle.length / 2; i += 1) {
      const pair = [circle[i], circle[circle.length - 1 - i]];
      if (!pair.includes(null)) pairs.push(pair);
    }
    // The first team stays still and the others move round one place.
    circle = [circle[0], circle.at(-1), ...circle.slice(1, -1)];
  }
  return pairs;
}

const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const twoDigits = (number) => String(number).padStart(2, '0');

function addDays(date, days) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export const lastStartOfDay = ({ startsAt, minutesApart, matchesPerDay }) =>
  minutesOf(startsAt) + (matchesPerDay - 1) * minutesApart;

// The day and time of the match at this place in the list, counting from 0.
export function slotFor(index, { startsOn, startsAt, minutesApart, matchesPerDay }) {
  if (!startsOn) return { playsOn: null, startsAt: null };
  const minutes = minutesOf(startsAt) + (index % matchesPerDay) * minutesApart;
  return {
    playsOn: addDays(startsOn, Math.floor(index / matchesPerDay)),
    startsAt: `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`,
  };
}

// The fewest players who can bowl every over within the limit for each bowler.
export const minimumSide = ({ oversPerInnings, maxOversPerBowler }) =>
  Math.max(2, maxOversPerBowler === null ? 2 : Math.ceil(oversPerInnings / maxOversPerBowler));
