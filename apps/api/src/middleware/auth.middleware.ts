// ============================================================================
// Auth Middleware — JWT verification, blacklist check, user injection
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, isTokenBlacklisted, type TokenPayload } from '../services/auth.service';
import { UnauthorizedError, TokenExpiredError, TokenBlacklistedError } from '../utils/errors';
import { JsonWebTokenError, TokenExpiredError as JwtExpiredError } from 'jsonwebtoken';

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

/**
 * Require a valid JWT access token.
 * Attaches decoded payload to req.user
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing Authorization header');
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyAccessToken(token);

    // Check async blacklist — we use a promise-based approach
    isTokenBlacklisted(payload.jti).then((blacklisted) => {
      if (blacklisted) {
        return next(new TokenBlacklistedError());
      }
      req.user = payload;
      next();
    }).catch(() => {
      // If Redis is down, allow the request through (fail-open for auth check)
      req.user = payload;
      next();
    });
  } catch (error) {
    if (error instanceof JwtExpiredError) {
      throw new TokenExpiredError();
    }
    if (error instanceof JsonWebTokenError) {
      throw new UnauthorizedError('Invalid token');
    }
    throw error;
  }
}

/**
 * Optional auth — sets req.user if token present but doesn't require it
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);
    req.user = payload;
  } catch {
    // Token invalid or expired — continue without user
  }

  next();
}
