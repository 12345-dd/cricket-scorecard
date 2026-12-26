import { Router } from 'express';
import mongoose from 'mongoose';
import { createFixturesSchema, matchDetailsSchema, ROLE, tossSchema } from '@cricket/shared';
import { requireTournamentRole } from '../../middleware/require-tournament-role.js';
import { validateBody } from '../../middleware/validate-body.js';
import { AppError } from '../../utils/app-error.js';
import { Membership } from '../tournaments/membership.model.js';
import { Match } from './match.model.js';
import {
  clearToss, createFixtures, deleteMatch, deleteUnplayedMatches, getMatch, listMatches, recordToss, updateMatch,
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

export function createMatchesRouter() {
  const router = Router({ mergeParams: true });
  const organizerOnly = requireTournamentRole(ROLE.ORGANIZER);

  router.get('/', async (req, res) => {
    res.json({ matches: await listMatches(req.params.tournamentId, req.userId) });
  });

  router.post('/', organizerOnly, validateBody(createFixturesSchema), async (req, res) => {
    res.status(201).json({ created: await createFixtures(req.params.tournamentId, req.body) });
  });

  router.delete('/', organizerOnly, async (req, res) => {
    await deleteUnplayedMatches(req.params.tournamentId);
    res.status(204).end();
  });

  router.get('/:matchId', async (req, res) => {
    const { tournamentId, matchId } = req.params;
    res.json({ match: await getMatch(tournamentId, matchId, req.userId) });
  });

  router.put('/:matchId', organizerOnly, loadScoredMatch, validateBody(matchDetailsSchema), async (req, res) => {
    await updateMatch(req.match, req.body);
    res.status(204).end();
  });

  router.delete('/:matchId', organizerOnly, loadScoredMatch, async (req, res) => {
    await deleteMatch(req.match);
    res.status(204).end();
  });

  router.put('/:matchId/toss', loadScoredMatch, validateBody(tossSchema), async (req, res) => {
    await recordToss(req.match, req.body);
    res.status(204).end();
  });

  router.delete('/:matchId/toss', loadScoredMatch, async (req, res) => {
    await clearToss(req.match);
    res.status(204).end();
  });

  return router;
}
