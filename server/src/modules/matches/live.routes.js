import { Router } from 'express';
import { getPublicMatch } from './matches.service.js';

// Open to anyone with the link, without an account.
export function createLiveRouter() {
  const router = Router();
  router.get('/:matchId', async (req, res) => {
    res.json(await getPublicMatch(req.params.matchId));
  });
  return router;
}
