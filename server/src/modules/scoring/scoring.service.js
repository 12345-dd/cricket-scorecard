import { computeMatch, extendMatch, MATCH_STATUS, ScoringError } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { Match } from '../matches/match.model.js';
import { MatchEvent } from './match-event.model.js';

const { LIVE, TOSS } = MATCH_STATUS;
const ATTEMPTS = 3;

const toEntry = ({ clientEventId, seq, innings, event }) => ({ id: clientEventId, seq, innings, event });

async function loadLog(matchId) {
  const entries = await MatchEvent.find({ matchId }).sort({ seq: 1 }).lean();
  return entries.map(toEntry);
}

const lastSeqOf = (log) => log.at(-1)?.seq ?? 0;
const idsOf = (picks) => picks.map(({ playerId }) => playerId.toString());
const setupOf = ({ rules, toss, home, away }) => ({ rules, toss, sides: { home: idsOf(home), away: idsOf(away) } });

const summarize = ({ status, innings, result }, lastSeq) => ({
  status,
  lastSeq,
  result,
  score: innings.map(({ side, superOver, runs, wickets, oversText }) => ({ side, ...(superOver && { superOver }), runs, wickets, oversText })),
});

// Kept on the match for lists. An older summary never replaces a newer one.
const saveSummary = (matchId, summary) =>
  Match.updateOne({ _id: matchId, lastSeq: { $lt: summary.lastSeq } }, summary);

export async function getScoring(match) {
  const log = await loadLog(match._id);
  if (!match.toss || match.abandoned) return { status: match.status, lastSeq: lastSeqOf(log), result: match.result, score: [], log };
  const summary = summarize(computeMatch(setupOf(match), log), lastSeqOf(log));
  // Catches up if the server stopped between saving a ball and its summary.
  if (match.lastSeq < summary.lastSeq) await saveSummary(match._id, summary);
  return { ...summary, log };
}

// Works out many matches at once: [{ match, innings, result }]. innings is empty if nobody batted. Leaves out any that turn out to be unfinished.
export async function computeFinished(matches) {
  const entries = await MatchEvent.find({ matchId: { $in: matches.map(({ _id }) => _id) } }).sort({ seq: 1 }).lean();
  const logs = Map.groupBy(entries, ({ matchId }) => matchId.toString());
  return matches
    .map((match) => ({
      match,
      ...(match.abandoned ? { innings: [], result: match.result } : computeMatch(setupOf(match), (logs.get(match.id) ?? []).map(toEntry))),
    }))
    .filter(({ result }) => result);
}

function extend(match, log, added) {
  try {
    return extendMatch(setupOf(match), log, added);
  } catch (error) {
    if (!(error instanceof ScoringError)) throw error;
    throw new AppError(422, error.code, error.message, { entryId: error.entryId });
  }
}

// Saves every entry or, if one breaks the rules, none of them. Safe to send again.
export async function addEntries(matchId, userId, entries) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const [match, log] = await Promise.all([Match.findById(matchId), loadLog(matchId)]);
    if (match?.abandoned) throw new AppError(409, 'MATCH_ABANDONED', 'This match was abandoned. Put it back in the fixtures to score it');
    if (!match?.toss) throw new AppError(409, 'TOSS_NEEDED', 'Record the toss before scoring');

    const saved = new Map(log.map((entry) => [entry.id, entry]));
    const added = entries.filter(({ id }) => !saved.has(id));
    const lastSeq = lastSeqOf(log);
    if (added.some(({ seq }, index) => seq !== lastSeq + index + 1)) {
      throw new AppError(409, 'LOG_CHANGED', 'This match was also scored on another device. Reload to see the latest score');
    }
    const summary = summarize(extend(match, log, added), lastSeq + added.length);

    // Locks the toss. If it was changed since it was read above, start again with the new sides.
    if (added.length > 0 && match.status === TOSS) {
      const locked = await Match.updateOne(
        { _id: matchId, status: TOSS, updatedAt: match.updatedAt },
        { status: LIVE },
      );
      if (locked.matchedCount === 0) continue;
    }

    try {
      await MatchEvent.insertMany(
        added.map(({ id, seq, innings, event }) => ({ matchId, clientEventId: id, seq, innings, event, userId })),
      );
    } catch (error) {
      // Another request got there first. Look again: it may have been this same one, sent twice.
      if (error.code !== 11000) throw error;
      continue;
    }
    await saveSummary(matchId, summary);
    return { summary, entries: entries.map((entry) => saved.get(entry.id) ?? entry) };
  }
  throw new AppError(409, 'LOG_CHANGED', 'This match is being scored on another device. Reload to see the latest score');
}

export const deleteLogs = (matchIds) => MatchEvent.deleteMany({ matchId: { $in: matchIds } });
