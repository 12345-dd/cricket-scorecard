import { fieldErrors } from '@cricket/shared';
import { AppError } from '../utils/app-error.js';

export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    throw new AppError(400, 'INVALID_INPUT', 'Check the form', fieldErrors(result.error));
  }
  req.body = result.data;
  next();
};
