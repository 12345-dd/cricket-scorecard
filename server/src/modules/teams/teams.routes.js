import { Router } from 'express';
import mongoose from 'mongoose';
import {
  addPlayersSchema, newTeamSchema, playerDetailsSchema, ROLE, teamDetailsSchema, teamStatusSchema,
} from '@cricket/shared';
import { requireTournamentRole } from '../../middleware/require-tournament-role.js';
import { validateBody } from '../../middleware/validate-body.js';
import { AppError } from '../../utils/app-error.js';
import { Membership } from '../tournaments/membership.model.js';
import { claimAsMe, getPlayerLink, unlinkPlayer } from './player-links.service.js';
import { Team } from './team.model.js';
import {
  addPlayers, addTeam, removePlayer, removeTeam, setTeamStatus, updatePlayer, updateTeam,
} from './teams.service.js';

// Finds the team inside this tournament, for its captain or the organizer.
async function loadManagedTeam(req, res, next) {
  const { tournamentId, teamId } = req.params;
  const team =
    [tournamentId, teamId].every((id) => mongoose.isValidObjectId(id)) &&
    (await Team.findOne({ _id: teamId, tournamentId }));
  const allowed =
    team &&
    (team.captainId?.equals(req.userId) ||
      (await Membership.exists({ tournamentId, userId: req.userId, role: ROLE.ORGANIZER })));
  if (!allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this team');
  req.team = team;
  next();
}

function checkPlayerId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.playerId)) throw new AppError(404, 'NOT_FOUND', 'This player is no longer in the squad');
  next();
}

export function createTeamsRouter() {
  const router = Router({ mergeParams: true });
  const organizerOnly = requireTournamentRole(ROLE.ORGANIZER);

  router.post('/', organizerOnly, validateBody(newTeamSchema), async (req, res) => {
    res.status(201).json({ team: await addTeam(req.params.tournamentId, req.userId, req.body) });
  });

  router.put('/:teamId', loadManagedTeam, validateBody(teamDetailsSchema), async (req, res) => {
    await updateTeam(req.team, req.body);
    res.status(204).end();
  });

  router.put(
    '/:teamId/status',
    organizerOnly,
    loadManagedTeam,
    validateBody(teamStatusSchema),
    async (req, res) => {
      await setTeamStatus(req.team, req.body.status);
      res.status(204).end();
    },
  );

  router.delete('/:teamId', organizerOnly, loadManagedTeam, async (req, res) => {
    await removeTeam(req.team);
    res.status(204).end();
  });

  router.post('/:teamId/players', loadManagedTeam, validateBody(addPlayersSchema), async (req, res) => {
    await addPlayers(req.team, req.body.players);
    res.status(204).end();
  });

  router.put('/:teamId/players/:playerId', loadManagedTeam, checkPlayerId, validateBody(playerDetailsSchema), async (req, res) => {
    await updatePlayer(req.team, req.params.playerId, req.body);
    res.status(204).end();
  });

  router.delete('/:teamId/players/:playerId', loadManagedTeam, async (req, res) => {
    if (mongoose.isValidObjectId(req.params.playerId)) await removePlayer(req.team, req.params.playerId);
    res.status(204).end();
  });

  // A captain or organizer saying which player they are.
  router.post('/:teamId/players/:playerId/me', loadManagedTeam, checkPlayerId, async (req, res) => {
    await claimAsMe(req.team, req.params.playerId, req.userId);
    res.status(204).end();
  });

  // The private link for a player to claim their own name. Asking again gives the same one.
  router.post('/:teamId/players/:playerId/link', loadManagedTeam, checkPlayerId, async (req, res) => {
    res.json(await getPlayerLink(req.team, req.params.playerId));
  });

  router.delete('/:teamId/players/:playerId/link', loadManagedTeam, checkPlayerId, async (req, res) => {
    await unlinkPlayer(req.team, req.params.playerId);
    res.status(204).end();
  });

  return router;
}
