import { AppError } from '../utils/app-error.js';

export const requireAuth = (tokens) => async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  const userId = scheme === 'Bearer' && token ? await tokens.verifyAccessToken(token) : null;
  if (!userId) throw new AppError(401, 'NOT_SIGNED_IN', 'Sign in to continue');
  req.userId = userId;
  next();
};
