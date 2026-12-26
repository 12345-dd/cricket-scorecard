import { Router } from 'express';
import { teamRegistrationSchema } from '@cricket/shared';
import { validateBody } from '../../middleware/validate-body.js';
import { getInvitation, registerTeam } from './teams.service.js';

export function createRegistrationsRouter({ requireAuth }) {
  const router = Router();

  // Open to anyone with the link, so captains can see the rules before signing up.
  router.get('/:token', async (req, res) => {
    res.json({ tournament: await getInvitation(req.params.token) });
  });

  router.post('/:token', requireAuth, validateBody(teamRegistrationSchema), async (req, res) => {
    res.status(201).json(await registerTeam(req.params.token, req.userId, req.body));
  });

  return router;
}
