import mongoose from 'mongoose';
import { Membership } from '../modules/tournaments/membership.model.js';
import { AppError } from '../utils/app-error.js';

// Use after requireAuth, on routes with a :tournamentId parameter.
export const requireTournamentRole = (...roles) => async (req, res, next) => {
  const { tournamentId } = req.params;
  const allowed =
    mongoose.isValidObjectId(tournamentId) &&
    (await Membership.exists({ tournamentId, userId: req.userId, role: { $in: roles } }));
  if (!allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to do this');
  next();
};
