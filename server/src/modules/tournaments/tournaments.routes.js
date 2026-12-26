import { Router } from 'express';
import { countMyRoles } from './tournaments.service.js';

export function createTournamentsRouter({ requireAuth }) {
  const router = Router();

  router.get('/my-roles', requireAuth, async (req, res) => {
    res.json({ roles: await countMyRoles(req.userId) });
  });

  return router;
}
