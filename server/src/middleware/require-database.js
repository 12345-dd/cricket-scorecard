import { AppError } from '../utils/app-error.js';

// Fails straight away instead of leaving the request waiting for MongoDB to return.
export const requireDatabase = (getDatabaseState) => (req, res, next) => {
  if (getDatabaseState() !== 'connected') {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The service is temporarily unavailable');
  }
  next();
};
