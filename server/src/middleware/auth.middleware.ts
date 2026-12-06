import type { NextFunction, Request, Response } from 'express';
import { isUuid } from '../db';
import { userModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyToken } from '../utils/jwt';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    role: 'student' | 'admin';
  };
}

/**
 * Protects a route. The token must be valid, unexpired AND still match the user's current session
 * version in the database — so logging out or resetting a password signs old tokens out immediately.
 * The role is always read from the database, never trusted from the token.
 */
export const requireAuth = asyncHandler(async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token missing or invalid.');
  }

  let payload;
  try {
    payload = verifyToken(authHeader.slice(7));
  } catch {
    throw new ApiError(401, 'Session expired or invalid token.');
  }

  const user = isUuid(payload.userId) ? await userModel.findAuthState(payload.userId) : undefined;
  if (!user || user.tokenVersion !== payload.tv) {
    throw new ApiError(401, 'Session expired or invalid token.');
  }

  req.user = { userId: user.id, role: user.role };
  next();
});

export function requireAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    throw new ApiError(403, 'Administrator privileges required.');
  }
  next();
}
