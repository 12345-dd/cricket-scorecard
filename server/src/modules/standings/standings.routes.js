import { Router } from 'express';
import { getStandings } from './standings.service.js';

export function createStandingsRouter() {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    res.json(await getStandings(req.params.tournamentId, req.userId));
  });
  return router;
}
