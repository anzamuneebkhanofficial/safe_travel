import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import { sendError } from '../utils/response.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fields = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return sendError(res, 400, 'INVALID_INPUT', 'Invalid request input.', fields);
  }

  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.fields);
  }

  if (err?.type === 'entity.too.large') {
    return sendError(res, 413, 'TOO_LARGE', 'Request payload is too large.');
  }

  req.log?.error({ err }, 'Unhandled error');
  return sendError(res, 500, 'INTERNAL', 'An unexpected internal error occurred.');
}
