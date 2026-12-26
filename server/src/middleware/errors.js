import { AppError } from '../utils/app-error.js';

export function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

function toAppError(error) {
  if (error instanceof AppError) return error;
  // Express and its parsers put a 4xx status on errors the client caused.
  if (error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'BAD_REQUEST', error.message);
  }
  console.error(error);
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

// Express identifies error handlers by their four arguments.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message, fields } = toAppError(error);
  res.status(status).json({ error: { code, message, fields } });
}
