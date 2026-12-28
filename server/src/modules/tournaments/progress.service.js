import {
  bracketFor, computeStandings, DEFAULT_FORMAT, FORMAT, MATCH_STATUS, missingLeagueMatches, resolveBracket, TEAM_STATUS, whoGoesThrough,
} from '@cricket/shared';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { Match } from '../matches/match.model.js';
import { inPlayingOrder } from '../matches/matches.service.js';
import { computeFinished } from '../scoring/scoring.service.js';
import { Team } from '../teams/team.model.js';
import { Tournament } from './tournament.model.js';

const { SCHEDULED, COMPLETED } = MATCH_STATUS;
const idOf = (value) => value.toString();

// Where the tournament stands: the table, the matches that decide the title, and the champion.
// Worked out from the scoring logs each time, so corrections to old matches always count.
async function computeProgress(tournament) {
  const tournamentId = tournament._id;
  const format = tournament.format ?? DEFAULT_FORMAT;
  const [teams, matches] = await Promise.all([
    Team.find({ tournamentId, status: TEAM_STATUS.APPROVED }).sort({ _id: 1 }),
    Match.find({ tournamentId }),
  ]);
  const league = matches.filter(({ stage }) => !stage).sort(inPlayingOrder);
  const stages = matches.filter(({ stage }) => stage);
  const isKnockout = format.type === FORMAT.KNOCKOUT;

  const finished = await computeFinished(league.filter(({ status }) => status === COMPLETED));
  const rows = isKnockout ? [] : computeStandings({
    teamIds: teams.map(({ id }) => id),
    points: tournament.points,
    matches: finished.map(({ match, innings, result }) => ({ homeId: idOf(match.homeId), awayId: idOf(match.awayId), innings, result })),
  });

  // A team approved late does not hold up the title until it has matches to play.
  const playing = teams.map(({ id }) => id).filter((id) => league.some(({ homeId, awayId }) => homeId.equals(id) || awayId.equals(id)));
  const leagueDone =
    league.length > 0 && finished.length === league.length &&
    missingLeagueMatches(format, playing, league.map(({ pairKey }) => pairKey)).length === 0;

  // Once a playoff has begun, the places are settled.
  const begun = stages.some(({ status }) => status !== SCHEDULED);
  const saved = tournament.seeds?.length > 0 ? tournament.seeds.map(idOf) : null;
  const seeds = isKnockout || begun ? saved : leagueDone ? rows.map(({ teamId }) => teamId) : null;

  const byStage = new Map(stages.map((match) => {
    const homeId = idOf(match.homeId);
    const awayId = idOf(match.awayId);
    const placeOf = (id) => ((seeds ?? []).indexOf(id) + 1) || Infinity;
    const winner = match.status === COMPLETED && whoGoesThrough(match.result, placeOf(homeId) <= placeOf(awayId) ? 'home' : 'away');
    return [match.stage, { homeId, awayId, started: match.status !== SCHEDULED, winnerId: winner ? (winner === 'home' ? homeId : awayId) : null }];
  }));
  const nodes = resolveBracket(bracketFor(format, isKnockout ? (saved?.length ?? 0) : teams.length), seeds, byStage);
  const championId = nodes.length > 0 ? nodes.at(-1).winnerId : format.type === FORMAT.LEAGUE && leagueDone ? rows[0].teamId : null;

  return { tournament, format, teams, matches, league, stages, rows, playedCount: finished.length, leagueDone, seeds, nodes, championId };
}

// Makes the playoff matches as soon as both teams are known, and takes back those that no longer are.
async function saveStages({ tournament, matches, stages, nodes }) {
  const lastNumber = Math.max(0, ...matches.map(({ number }) => number));
  const planned = tournament.stageSlots ?? {};
  const fresh = [];
  for (const { key, homeId, awayId } of nodes) {
    const match = stages.find(({ stage }) => stage === key);
    const known = homeId && awayId;
    if (!match && known) {
      fresh.push({ tournamentId: tournament._id, stage: key, pairKey: `stage:${key}`, homeId, awayId, number: lastNumber + fresh.length + 1, ...planned[key] });
    }
    // The status is part of each query, in case the match starts meanwhile.
    if (match?.status !== SCHEDULED) continue;
    if (!known) await Match.deleteOne({ _id: match._id, status: SCHEDULED });
    else if (!match.homeId.equals(homeId) || !match.awayId.equals(awayId)) {
      await Match.updateOne({ _id: match._id, status: SCHEDULED }, { homeId, awayId });
    }
  }
  const gone = stages.filter(({ stage }) => !nodes.some(({ key }) => key === stage)).map(({ _id }) => _id);
  if (gone.length > 0) await Match.deleteMany({ _id: { $in: gone }, status: SCHEDULED });
  if (fresh.length > 0) {
    // Another request may have made the same ones just now.
    await Match.insertMany(fresh, { ordered: false }).catch((error) => {
      if (!isDuplicate(error, 'pairKey')) throw error;
    });
  }
  return fresh.length > 0 || gone.length > 0;
}

// Brings the playoffs and the champion up to date. Safe to run at any time, any number of times.
export async function syncTournament(tournamentId) {
  const tournament = await Tournament.findById(tournamentId);
  if (!tournament) return null;
  const progress = await computeProgress(tournament);
  await saveStages(progress);
  const { seeds, championId } = progress;
  const changed =
    String(tournament.championId) !== String(championId) || (tournament.seeds ?? []).join() !== (seeds ?? []).join();
  // A knockout's draw is made once, by createFixtures.
  if (changed) await Tournament.updateOne({ _id: tournamentId }, progress.format.type === FORMAT.KNOCKOUT ? { championId } : { championId, seeds: seeds ?? [] });
  return progress;
}

// For tournaments saved before there were champions.
export async function syncIfNew(tournamentId) {
  const isNew = await Tournament.exists({ _id: tournamentId, championId: { $exists: false } });
  if (isNew) await syncTournament(tournamentId);
}
