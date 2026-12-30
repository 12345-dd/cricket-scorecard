import { randomBytes, randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import {
  bracketFor, DEFAULT_FORMAT, FORMAT, MATCH_STATUS, minimumSide, missingLeagueMatches, NO_RESULT, ROLE, slotFor, TEAM_STATUS,
} from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { deleteLogs, getScoring } from '../scoring/scoring.service.js';
import { Player } from '../teams/player.model.js';
import { Team } from '../teams/team.model.js';
import { presentPlayer } from '../teams/teams.service.js';
import { Membership } from '../tournaments/membership.model.js';
import { Tournament } from '../tournaments/tournament.model.js';
import { findMyPlaces, openTournament } from '../tournaments/tournaments.service.js';
import { Match } from './match.model.js';

const { SCHEDULED, TOSS, LIVE, COMPLETED } = MATCH_STATUS;
const DASHBOARD_MATCHES = 12;
const invalid = (fields) => new AppError(400, 'INVALID_INPUT', 'Check the form', fields);
const alreadyStarted = () => new AppError(409, 'MATCH_STARTED', 'This match has started, so this can’t be changed');

const withNames = (query) =>
  query.populate('homeId', 'name shortName').populate('awayId', 'name shortName').populate('scorerId', 'name');
const presentTeam = ({ id, name, shortName }) => ({ id, name, shortName });

const presentMatch = (match, { userId, isOrganizer }) => ({
  id: match.id,
  number: match.number,
  stage: match.stage,
  playsOn: match.playsOn,
  startsAt: match.startsAt,
  status: match.status,
  home: presentTeam(match.homeId),
  away: presentTeam(match.awayId),
  scorer: match.scorerId && { id: match.scorerId.id, name: match.scorerId.name },
  canScore: isOrganizer || match.scorerId?.id === userId,
  toss: match.toss && { winner: match.toss.winner, decision: match.toss.decision },
  score: match.score,
  result: match.result,
  manOfTheMatch: match.manOfTheMatch ?? null,
  isAbandoned: match.abandoned,
});

const presentSide = (picks) => picks.map(({ playerId, name, role, isCaptain }) => ({ id: playerId.toString(), name, role, isCaptain }));

// Matches with no day come last, and matches with no time come last on their day.
const orderOf = ({ playsOn, startsAt }) => `${playsOn ?? '9999'} ${startsAt ?? '99'}`;
export const inPlayingOrder = (a, b) =>
  orderOf(a) === orderOf(b) ? a.number - b.number : orderOf(a) < orderOf(b) ? -1 : 1;

export async function listMatches(tournamentId, userId) {
  const { isOrganizer } = await openTournament(tournamentId, userId);
  const matches = await withNames(Match.find({ tournamentId }));
  return matches.sort(inPlayingOrder).map((match) => presentMatch(match, { userId, isOrganizer }));
}

const approvedTeams = (tournamentId) => Team.find({ tournamentId, status: TEAM_STATUS.APPROVED }).sort({ _id: 1 });

// How many matches createFixtures would make now.
export async function countMissing(tournamentId) {
  const [tournament, teams, existing] = await Promise.all([
    Tournament.findById(tournamentId), approvedTeams(tournamentId), Match.find({ tournamentId }).select('pairKey stage').lean(),
  ]);
  const format = tournament.format ?? DEFAULT_FORMAT;
  if (teams.length < 2) return 0;
  if (format.type === FORMAT.KNOCKOUT) return existing.length > 0 ? 0 : teams.length - 1;
  const made = existing.filter(({ stage }) => !stage).map(({ pairKey }) => pairKey);
  return missingLeagueMatches(format, teams.map(({ id }) => id), made).length;
}

// For the dashboard: what is on now or next, then the newest results, from all the user's tournaments.
export async function listMyMatches(userId) {
  const { memberships, tournamentIds } = await findMyPlaces(userId);
  const inThese = { tournamentId: { $in: tournamentIds } };
  const [open, results] = await Promise.all([
    Match.find({ ...inThese, status: { $ne: COMPLETED } }).select('status playsOn startsAt number').lean(),
    withNames(Match.find({ ...inThese, status: COMPLETED }).sort({ updatedAt: -1 }).limit(DASHBOARD_MATCHES)).populate('tournamentId', 'name'),
  ]);

  // Matches whose day has gone without a ball come last.
  const today = new Date().toISOString().slice(0, 10);
  const urgency = ({ status, playsOn }) => (status === LIVE ? 0 : status === TOSS ? 1 : playsOn && playsOn < today ? 3 : 2);
  const ids = open
    .sort((a, b) => urgency(a) - urgency(b) || inPlayingOrder(a, b))
    .slice(0, DASHBOARD_MATCHES)
    .map(({ _id }) => _id);
  const found = await withNames(Match.find({ _id: { $in: ids } })).populate('tournamentId', 'name');
  const upcoming = ids.map((id) => found.find((match) => match._id.equals(id))).filter(Boolean);

  const present = (match) => {
    const { id, name } = match.tournamentId;
    const isOrganizer = memberships.some(({ tournamentId, role }) => role === ROLE.ORGANIZER && tournamentId.equals(id));
    return { ...presentMatch(match, { userId, isOrganizer }), tournament: { id, name } };
  };
  return { upcoming: upcoming.map(present), results: results.map(present) };
}

// What anyone with the link may see. Leaves out the scorer, and squads until the sides are picked.
export async function getPublicMatch(matchId) {
  const match = mongoose.isValidObjectId(matchId) && (await withNames(Match.findById(matchId)));
  const tournament = match && (await Tournament.findById(match.tournamentId));
  if (!tournament) throw new AppError(404, 'NOT_FOUND', 'This match isn’t here. Ask for the link again');

  const { scorer, canScore, ...details } = presentMatch(match, {});
  const { log, ...summary } = await getScoring(match);
  return {
    match: {
      ...details,
      ...summary,
      tournament: { name: tournament.name, venue: tournament.venue },
      rules: match.rules ?? tournament.rules,
      sides: { home: presentSide(match.home), away: presentSide(match.away) },
    },
    log,
  };
}

const newOverlayToken = () => randomBytes(16).toString('base64url');

// The same link each time, until it is replaced.
export async function getOverlayToken(match) {
  await Match.updateOne({ _id: match._id, overlayToken: null }, { overlayToken: newOverlayToken() });
  return (await Match.findById(match._id).select('overlayToken').lean()).overlayToken;
}

export async function resetOverlayToken(match) {
  const overlayToken = newOverlayToken();
  await Match.updateOne({ _id: match._id }, { overlayToken });
  return overlayToken;
}

export async function getOverlayMatch(matchId, token) {
  const isRight =
    mongoose.isValidObjectId(matchId) && typeof token === 'string' && token !== '' && (await Match.exists({ _id: matchId, overlayToken: token }));
  if (!isRight) throw new AppError(404, 'LINK_NOT_FOUND', 'This overlay link no longer works. Copy the new one from the match');
  return getPublicMatch(matchId);
}

export async function getMatch(tournamentId, matchId, userId) {
  const { tournament, isOrganizer } = await openTournament(tournamentId, userId);
  const match =
    mongoose.isValidObjectId(matchId) && (await withNames(Match.findOne({ _id: matchId, tournamentId })));
  if (!match) throw new AppError(404, 'NOT_FOUND', 'This match is no longer in the fixtures');

  const players = await Player.find({ teamId: { $in: [match.homeId._id, match.awayId._id] } }).sort({ _id: 1 });
  const squadOf = (team) =>
    players.filter(({ teamId }) => teamId.equals(team._id)).map(presentPlayer);

  return {
    ...presentMatch(match, { userId, isOrganizer }),
    isOrganizer,
    tournament: { id: tournament.id, name: tournament.name, venue: tournament.venue },
    rules: match.rules ?? tournament.rules,
    squads: { home: squadOf(match.homeId), away: squadOf(match.awayId) },
    sides: { home: presentSide(match.home), away: presentSide(match.away) },
  };
}

// Days and times for the matches after the first ones, whose teams are not known yet.
const slotsFor = (nodes, plan, from) => Object.fromEntries(nodes.map(({ key }, index) => [key, slotFor(from + index, plan)]));

function shuffle(list) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

// Draws the knockout. syncTournament then makes the matches, round by round.
async function drawKnockout(tournamentId, teams, plan) {
  const nodes = bracketFor({ type: FORMAT.KNOCKOUT }, teams.length);
  const { modifiedCount } = await Tournament.updateOne(
    // Only one draw, even when the button is pressed twice.
    { _id: tournamentId, 'seeds.0': { $exists: false } },
    { seeds: shuffle(teams.map(({ _id }) => _id)), stageSlots: slotsFor(nodes, plan, 0) },
  );
  return modifiedCount > 0 ? nodes.length : 0;
}

// Adds the league matches that approved teams do not have yet, so late teams can be added. For a knockout, makes the draw.
// Run syncTournament afterwards.
export async function createFixtures(tournamentId, plan) {
  const [tournament, teams, existing] = await Promise.all([
    Tournament.findById(tournamentId),
    approvedTeams(tournamentId),
    Match.find({ tournamentId }).select('pairKey number stage status').lean(),
  ]);
  const format = tournament.format ?? DEFAULT_FORMAT;
  if (teams.length < 2) throw new AppError(409, 'NOT_ENOUGH_TEAMS', 'Approve at least 2 teams first');
  if (format.type === FORMAT.KNOCKOUT) return drawKnockout(tournamentId, teams, plan);
  if (existing.some(({ stage, status }) => stage && status !== SCHEDULED)) {
    throw new AppError(409, 'PLAYOFFS_STARTED', 'The playoffs have started, so no more league matches can be added');
  }

  const lastNumber = Math.max(0, ...existing.map((match) => match.number));
  const made = existing.filter(({ stage }) => !stage).map(({ pairKey }) => pairKey);
  const fresh = missingLeagueMatches(format, teams.map((team) => team.id), made);

  try {
    await Match.insertMany(
      fresh.map(({ homeId, awayId, key }, index) => ({
        tournamentId,
        homeId,
        awayId,
        pairKey: key,
        number: lastNumber + index + 1,
        ...slotFor(index, plan),
      })),
    );
  } catch (error) {
    if (!isDuplicate(error, 'pairKey')) throw error;
    throw new AppError(409, 'ALREADY_CREATED', 'These fixtures were just created. Reload the page');
  }
  if (fresh.length > 0) {
    await Tournament.updateOne({ _id: tournamentId }, { stageSlots: slotsFor(bracketFor(format, teams.length), plan, fresh.length) });
  }
  return fresh.length;
}

export async function updateMatch(match, { playsOn, startsAt, scorerId }) {
  const { tournamentId } = match;
  const canScore =
    scorerId === null ||
    (await Membership.exists({ tournamentId, userId: scorerId, role: { $in: [ROLE.ORGANIZER, ROLE.SCORER] } }));
  if (!canScore) throw invalid({ scorerId: 'This person is no longer a scorer' });
  await Match.updateOne({ _id: match._id }, { playsOn, startsAt, scorerId });
}

// Calls off a match before its first ball. It counts as played, with no result. Run syncTournament afterwards.
export async function abandonMatch(match) {
  const { matchedCount } = await Match.updateOne(
    { _id: match._id, status: { $in: [SCHEDULED, TOSS] } },
    { status: COMPLETED, abandoned: true, score: [], result: NO_RESULT },
  );
  if (matchedCount === 0 && !match.abandoned) {
    throw new AppError(409, 'MATCH_STARTED', 'This match has started. Abandon it from the scoring screen');
  }
}

// Puts an abandoned match back in the fixtures, as it was. Run syncTournament afterwards.
export async function restoreMatch(match) {
  await Match.updateOne(
    { _id: match._id, abandoned: true },
    { status: match.toss ? TOSS : SCHEDULED, abandoned: false, result: null },
  );
}

// Only matches nobody has started. The status is part of the query, in case it changes meanwhile.
export async function deleteMatch(match) {
  if (match.stage) throw new AppError(409, 'PLAYOFF_MATCH', 'This match is part of the playoffs, so it can’t be deleted on its own');
  const { deletedCount } = await Match.deleteOne({ _id: match._id, status: SCHEDULED });
  if (deletedCount === 0) {
    throw new AppError(409, 'MATCH_STARTED', 'The toss is done. Clear the toss before deleting this match');
  }
  await deleteLogs([match._id]);
}

// The playoffs follow the league, so only league matches are deleted here. A knockout is deleted whole, before it starts.
// Run syncTournament afterwards.
export async function deleteUnplayedMatches(tournamentId) {
  const { format = DEFAULT_FORMAT } = await Tournament.findById(tournamentId);
  const isKnockout = format.type === FORMAT.KNOCKOUT;
  if (isKnockout) {
    if (await Match.exists({ tournamentId, status: { $ne: SCHEDULED } })) {
      throw new AppError(409, 'KNOCKOUT_STARTED', 'The knockout has started, so the draw stays');
    }
    await Tournament.updateOne({ _id: tournamentId }, { $unset: { seeds: 1, stageSlots: 1 } });
  }
  const matchIds = await Match.distinct('_id', { tournamentId, status: SCHEDULED, ...(!isKnockout && { stage: null }) });
  await Match.deleteMany({ _id: { $in: matchIds }, status: SCHEDULED });
  await deleteLogs(matchIds);
}

async function pickSide(teamId, playerIds, rules) {
  const players = await Player.find({ _id: { $in: playerIds }, teamId });
  if (players.length !== playerIds.length) return { problem: 'Someone here is no longer in the squad' };
  if (players.length > rules.playersPerSide) return { problem: `Pick ${rules.playersPerSide} players or fewer` };
  const fewest = minimumSide(rules);
  if (players.length < fewest) return { problem: `Pick at least ${fewest}, so every over can be bowled` };
  const found = new Map(players.map((player) => [player.id, player]));
  return {
    picks: playerIds.map((playerId) => {
      const { name, role, isCaptain } = found.get(playerId);
      return { playerId, name, role, isCaptain };
    }),
  };
}

// Can be done again, to correct it, until the first ball.
export async function recordToss(match, { winner, decision, home, away }) {
  const { rules } = await Tournament.findById(match.tournamentId);
  const [homeSide, awaySide] = await Promise.all([
    pickSide(match.homeId, home, rules),
    pickSide(match.awayId, away, rules),
  ]);
  if (homeSide.problem || awaySide.problem) {
    throw invalid({
      ...(homeSide.problem && { home: homeSide.problem }),
      ...(awaySide.problem && { away: awaySide.problem }),
    });
  }
  const { matchedCount } = await Match.updateOne(
    // The teams too: a playoff's can still change until the toss.
    { _id: match._id, status: { $in: [SCHEDULED, TOSS] }, homeId: match.homeId, awayId: match.awayId },
    { status: TOSS, toss: { winner, decision }, home: homeSide.picks, away: awaySide.picks, rules, score: [] },
  );
  if (matchedCount === 0) throw alreadyStarted();
}

export async function clearToss(match) {
  const { matchedCount } = await Match.updateOne(
    { _id: match._id, status: { $in: [SCHEDULED, TOSS] } },
    { status: SCHEDULED, toss: null, home: [], away: [], rules: null, score: [] },
  );
  if (matchedCount === 0) throw alreadyStarted();
}
