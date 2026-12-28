import { Router } from 'express';
import { getOverlayMatch, getPublicMatch } from './matches.service.js';

// Open to anyone with the link, without an account.
export function createLiveRouter() {
  const router = Router();
  router.get('/:matchId', async (req, res) => {
    res.json(await getPublicMatch(req.params.matchId));
  });
  // Only with the private link that the scorer or organizer made.
  router.get('/:matchId/overlay', async (req, res) => {
    res.json(await getOverlayMatch(req.params.matchId, req.query.token));
  });
  return router;
}
