import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';

export function errorHandler(
  err: Error | ApiError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Malformed JSON bodies are a client error, not a server fault.
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ success: false, message: 'Invalid request body.' });
    return;
  }
  if (err.name === 'ValidationError') {
    res.status(400).json({ success: false, message: err.message });
    return;
  }

  const isApiError = err instanceof ApiError;
  const statusCode = isApiError ? err.statusCode : 500;
  // Deliberate ApiErrors carry user-safe messages; unexpected failures must not leak internals.
  const message = isApiError ? err.message : 'Internal server error';
  if (!isApiError || statusCode === 500) {
    console.error('[Server Error]', err);
  }
  res.status(statusCode).json({
    success: false,
    message,
  });
}
