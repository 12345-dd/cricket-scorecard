import { Router } from 'express';
import { registrationSchema, ROLE, tournamentSchema } from '@cricket/shared';
import { requireTournamentRole } from '../../middleware/require-tournament-role.js';
import { validateBody } from '../../middleware/validate-body.js';
import {
  createTournament,
  getTournament,
  listMyTournaments,
  resetRegistrationLink,
  setRegistrationOpen,
  updateTournament,
} from './tournaments.service.js';

export function createTournamentsRouter() {
  const router = Router();
  const organizerOnly = requireTournamentRole(ROLE.ORGANIZER);

  router.get('/mine', async (req, res) => {
    res.json({ tournaments: await listMyTournaments(req.userId) });
  });

  router.post('/', validateBody(tournamentSchema), async (req, res) => {
    res.status(201).json({ tournament: await createTournament(req.userId, req.body) });
  });

  router.get('/:tournamentId', async (req, res) => {
    res.json(await getTournament(req.params.tournamentId, req.userId));
  });

  router.put('/:tournamentId', organizerOnly, validateBody(tournamentSchema), async (req, res) => {
    res.json({ tournament: await updateTournament(req.params.tournamentId, req.body) });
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

  return router;
}
