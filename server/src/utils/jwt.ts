import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  userId: string;
  /** token_version of the user when the token was issued; a newer version means "signed out". */
  tv: number;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.jwtSecret) as Partial<JwtPayload>;
  if (typeof decoded.userId !== 'string' || typeof decoded.tv !== 'number') {
    throw new Error('Malformed token');
  }
  return { userId: decoded.userId, tv: decoded.tv };
}
