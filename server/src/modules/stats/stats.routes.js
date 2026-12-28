import { Router } from 'express';
import { getCareer, getPlayerGames, getTournamentStats } from './stats.service.js';

export function createStatsRouter() {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    res.json(await getTournamentStats(req.params.tournamentId, req.userId));
  });
  router.get('/:playerId', async (req, res) => {
    const { tournamentId, playerId } = req.params;
    res.json({ games: await getPlayerGames(tournamentId, playerId, req.userId) });
  });
  return router;
}

export function createCareerRouter() {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json(await getCareer(req.userId));
  });
  return router;
}
