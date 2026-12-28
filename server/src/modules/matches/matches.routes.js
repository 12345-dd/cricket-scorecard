import { isDeepStrictEqual } from 'node:util';
import { Router } from 'express';
import mongoose from 'mongoose';
import {
  addEntriesSchema, createFixturesSchema, matchDetailsSchema, ROLE, tossSchema,
} from '@cricket/shared';
import { requireTournamentRole } from '../../middleware/require-tournament-role.js';
import { validateBody } from '../../middleware/validate-body.js';
import { AppError } from '../../utils/app-error.js';
import { Membership } from '../tournaments/membership.model.js';
import { addEntries, getScoring } from '../scoring/scoring.service.js';
import { syncTournament } from '../tournaments/progress.service.js';
import { openTournament } from '../tournaments/tournaments.service.js';
import { Match } from './match.model.js';
import {
  abandonMatch, clearToss, countMissing, createFixtures, deleteMatch, deleteUnplayedMatches, getMatch, getOverlayToken, listMatches, listMyMatches, recordToss, resetOverlayToken, restoreMatch, updateMatch,
} from './matches.service.js';

// Finds the match inside this tournament, for its scorer or the organizer.
async function loadScoredMatch(req, res, next) {
  const { tournamentId, matchId } = req.params;
  const match =
    [tournamentId, matchId].every((id) => mongoose.isValidObjectId(id)) &&
    (await Match.findOne({ _id: matchId, tournamentId }));
  const allowed =
    match &&
    (match.scorerId?.equals(req.userId) ||
      (await Membership.exists({ tournamentId, userId: req.userId, role: ROLE.ORGANIZER })));
  if (!allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this match');
  req.match = match;
  next();
}

export function createMyMatchesRouter() {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json(await listMyMatches(req.userId));
  });
  return router;
}

export function createMatchesRouter({ publish }) {
  const router = Router({ mergeParams: true });
  const organizerOnly = requireTournamentRole(ROLE.ORGANIZER);

  router.get('/', async (req, res) => {
    const { tournamentId } = req.params;
    const matches = await listMatches(tournamentId, req.userId);
    res.json({ matches, missing: await countMissing(tournamentId) });
  });

  router.post('/', organizerOnly, validateBody(createFixturesSchema), async (req, res) => {
    const { tournamentId } = req.params;
    const created = await createFixtures(tournamentId, req.body);
    await syncTournament(tournamentId);
    res.status(201).json({ created });
  });

  router.delete('/', organizerOnly, async (req, res) => {
    await deleteUnplayedMatches(req.params.tournamentId);
    await syncTournament(req.params.tournamentId);
    res.status(204).end();
  });

  router.get('/:matchId', async (req, res) => {
    const { tournamentId, matchId } = req.params;
    res.json({ match: await getMatch(tournamentId, matchId, req.userId) });
  });

  router.put('/:matchId', organizerOnly, loadScoredMatch, validateBody(matchDetailsSchema), async (req, res) => {
    await updateMatch(req.match, req.body);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.delete('/:matchId', organizerOnly, loadScoredMatch, async (req, res) => {
    await deleteMatch(req.match);
    await syncTournament(req.match.tournamentId);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.put('/:matchId/toss', loadScoredMatch, validateBody(tossSchema), async (req, res) => {
    await recordToss(req.match, req.body);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.delete('/:matchId/toss', loadScoredMatch, async (req, res) => {
    await clearToss(req.match);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.put('/:matchId/abandoned', loadScoredMatch, async (req, res) => {
    await abandonMatch(req.match);
    await syncTournament(req.match.tournamentId);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.delete('/:matchId/abandoned', loadScoredMatch, async (req, res) => {
    await restoreMatch(req.match);
    await syncTournament(req.match.tournamentId);
    publish(req.match.id, 'match:changed');
    res.status(204).end();
  });

  router.post('/:matchId/overlay', loadScoredMatch, async (req, res) => {
    res.json({ token: await getOverlayToken(req.match) });
  });

  router.post('/:matchId/overlay/reset', loadScoredMatch, async (req, res) => {
    const token = await resetOverlayToken(req.match);
    // Overlays with the old link load again, and go blank.
    publish(req.match.id, 'match:changed');
    res.json({ token });
  });

  router.get('/:matchId/events', async (req, res) => {
    const { tournamentId, matchId } = req.params;
    await openTournament(tournamentId, req.userId);
    const match = mongoose.isValidObjectId(matchId) && (await Match.findOne({ _id: matchId, tournamentId }));
    if (!match) throw new AppError(404, 'NOT_FOUND', 'This match is no longer in the fixtures');
    res.json(await getScoring(match));
  });

  router.post('/:matchId/events', loadScoredMatch, validateBody(addEntriesSchema), async (req, res) => {
    const { summary, entries } = await addEntries(req.match._id, req.userId, req.body.entries);
    if (!isDeepStrictEqual(summary.result, req.match.result)) {
      // The score is saved whatever happens here. Opening the table tries again.
      await syncTournament(req.match.tournamentId).catch((error) => console.error('Could not update the playoffs', error));
    }
    // Entries sent again are published again. Watchers skip those they already have.
    publish(req.match.id, 'match:entries', { ...summary, entries });
    res.json(summary);
  });

  return router;
}
