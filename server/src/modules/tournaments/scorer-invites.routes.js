import { Router } from 'express';
import { acceptScorerInvite, getScorerInvite } from './scorers.service.js';

export function createScorerInvitesRouter({ requireAuth }) {
  const router = Router();

  // Open to anyone with the link, so scorers can see what it is before signing up.
  router.get('/:token', async (req, res) => {
    res.json({ tournament: await getScorerInvite(req.params.token) });
  });

  router.post('/:token', requireAuth, async (req, res) => {
    res.status(201).json(await acceptScorerInvite(req.params.token, req.userId));
  });

  return router;
}
