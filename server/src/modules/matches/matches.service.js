import mongoose from 'mongoose';
import {
  MATCH_STATUS, minimumSide, pairKey, ROLE, roundRobin, slotFor, TEAM_STATUS,
} from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { deleteLogs } from '../scoring/scoring.service.js';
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
});

// Matches with no day come last, and matches with no time come last on their day.
const orderOf = ({ playsOn, startsAt }) => `${playsOn ?? '9999'} ${startsAt ?? '99'}`;
export const inPlayingOrder = (a, b) =>
  orderOf(a) === orderOf(b) ? a.number - b.number : orderOf(a) < orderOf(b) ? -1 : 1;

export async function listMatches(tournamentId, userId) {
  const { isOrganizer } = await openTournament(tournamentId, userId);
  const matches = await withNames(Match.find({ tournamentId }));
  return matches.sort(inPlayingOrder).map((match) => presentMatch(match, { userId, isOrganizer }));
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

export async function getMatch(tournamentId, matchId, userId) {
  const { tournament, isOrganizer } = await openTournament(tournamentId, userId);
  const match =
    mongoose.isValidObjectId(matchId) && (await withNames(Match.findOne({ _id: matchId, tournamentId })));
  if (!match) throw new AppError(404, 'NOT_FOUND', 'This match is no longer in the fixtures');

  const players = await Player.find({ teamId: { $in: [match.homeId._id, match.awayId._id] } }).sort({ _id: 1 });
  const squadOf = (team) =>
    players.filter(({ teamId }) => teamId.equals(team._id)).map(presentPlayer);
  const sideOf = (picks) =>
    picks.map(({ playerId, name, role, isCaptain }) => ({ id: playerId.toString(), name, role, isCaptain }));

  return {
    ...presentMatch(match, { userId, isOrganizer }),
    isOrganizer,
    tournament: { id: tournament.id, name: tournament.name, venue: tournament.venue },
    rules: match.rules ?? tournament.rules,
    squads: { home: squadOf(match.homeId), away: squadOf(match.awayId) },
    sides: { home: sideOf(match.home), away: sideOf(match.away) },
  };
}

// Adds a match for each pair of approved teams that does not have one yet, so late teams can be added.
export async function createFixtures(tournamentId, plan) {
  const [teams, existing] = await Promise.all([
    Team.find({ tournamentId, status: TEAM_STATUS.APPROVED }).sort({ _id: 1 }),
    Match.find({ tournamentId }).select('pairKey number').lean(),
  ]);
  if (teams.length < 2) throw new AppError(409, 'NOT_ENOUGH_TEAMS', 'Approve at least 2 teams first');

  const made = new Set(existing.map((match) => match.pairKey));
  const lastNumber = Math.max(0, ...existing.map((match) => match.number));
  const pairs = roundRobin(teams.map((team) => team.id)).filter(([home, away]) => !made.has(pairKey(home, away)));

  try {
    await Match.insertMany(
      pairs.map(([homeId, awayId], index) => ({
        tournamentId,
        homeId,
        awayId,
        pairKey: pairKey(homeId, awayId),
        number: lastNumber + index + 1,
        ...slotFor(index, plan),
      })),
    );
  } catch (error) {
    if (!isDuplicate(error, 'pairKey')) throw error;
    throw new AppError(409, 'ALREADY_CREATED', 'These fixtures were just created. Reload the page');
  }
  return pairs.length;
}

export async function updateMatch(match, { playsOn, startsAt, scorerId }) {
  const { tournamentId } = match;
  const canScore =
    scorerId === null ||
    (await Membership.exists({ tournamentId, userId: scorerId, role: { $in: [ROLE.ORGANIZER, ROLE.SCORER] } }));
  if (!canScore) throw invalid({ scorerId: 'This person is no longer a scorer' });
  await Match.updateOne({ _id: match._id }, { playsOn, startsAt, scorerId });
}

// Only matches nobody has started. The status is part of the query, in case it changes meanwhile.
export async function deleteMatch(match) {
  const { deletedCount } = await Match.deleteOne({ _id: match._id, status: SCHEDULED });
  if (deletedCount === 0) {
    throw new AppError(409, 'MATCH_STARTED', 'The toss is done. Clear the toss before deleting this match');
  }
  await deleteLogs([match._id]);
}

export async function deleteUnplayedMatches(tournamentId) {
  const matchIds = await Match.distinct('_id', { tournamentId, status: SCHEDULED });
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
    { _id: match._id, status: { $in: [SCHEDULED, TOSS] } },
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
