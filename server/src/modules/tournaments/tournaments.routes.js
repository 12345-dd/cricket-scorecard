import { Router } from 'express';
import mongoose from 'mongoose';
import { registrationSchema, ROLE, tournamentSchema } from '@cricket/shared';
import { requireTournamentRole } from '../../middleware/require-tournament-role.js';
import { validateBody } from '../../middleware/validate-body.js';
import { syncIfNew, syncTournament } from './progress.service.js';
import { removeScorer } from './scorers.service.js';
import {
  createTournament,
  deleteTournament,
  getTournament,
  listMyTournaments,
  resetRegistrationLink,
  resetScorerLink,
  setRegistrationOpen,
  updateTournament,
} from './tournaments.service.js';

export function createTournamentsRouter({ publish }) {
  const router = Router();
  const organizerOnly = requireTournamentRole(ROLE.ORGANIZER);

  router.get('/mine', async (req, res) => {
    res.json({ tournaments: await listMyTournaments(req.userId) });
  });

  router.post('/', validateBody(tournamentSchema), async (req, res) => {
    res.status(201).json({ tournament: await createTournament(req.userId, req.body) });
  });

  router.get('/:tournamentId', async (req, res) => {
    const { tournamentId } = req.params;
    if (mongoose.isValidObjectId(tournamentId)) await syncIfNew(tournamentId);
    res.json(await getTournament(tournamentId, req.userId));
  });

  router.put('/:tournamentId', organizerOnly, validateBody(tournamentSchema), async (req, res) => {
    const tournament = await updateTournament(req.params.tournamentId, req.body);
    await syncTournament(req.params.tournamentId);
    res.json({ tournament });
  });

  router.delete('/:tournamentId', organizerOnly, async (req, res) => {
    const matchIds = await deleteTournament(req.params.tournamentId);
    matchIds.forEach((matchId) => publish(matchId, 'match:changed'));
    res.status(204).end();
  });

  router.put(
    '/:tournamentId/registration',
    organizerOnly,
    validateBody(registrationSchema),
    async (req, res) => {
      const { tournamentId } = req.params;
      res.json({ registration: await setRegistrationOpen(tournamentId, req.body.open) });
    },
  );

  router.post('/:tournamentId/registration/reset', organizerOnly, async (req, res) => {
    res.json({ registration: await resetRegistrationLink(req.params.tournamentId) });
  });

  router.post('/:tournamentId/scorers/reset', organizerOnly, async (req, res) => {
    res.json({ scoring: await resetScorerLink(req.params.tournamentId) });
  });

  router.delete('/:tournamentId/scorers/:userId', organizerOnly, async (req, res) => {
    await removeScorer(req.params.tournamentId, req.params.userId);
    res.status(204).end();
  });

  return router;
}
