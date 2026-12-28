import { Router } from 'express';
import { acceptPlayerInvite, getPlayerInvite } from './player-links.service.js';

export function createPlayerInvitesRouter({ requireAuth }) {
  const router = Router();

  // Open to anyone with the link, so players can see whose name it is before signing up.
  router.get('/:token', async (req, res) => {
    res.json(await getPlayerInvite(req.params.token));
  });

  router.post('/:token', requireAuth, async (req, res) => {
    res.status(201).json(await acceptPlayerInvite(req.params.token, req.userId));
  });

  return router;
}
