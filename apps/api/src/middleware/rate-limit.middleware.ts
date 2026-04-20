// ============================================================================
// Rate Limiting Middleware — Sliding window via Redis sorted sets
// From Infrastructure Docs Section 9.2
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import { sessionRedis } from '../config/redis';
import { CacheKeys } from '../services/cache.keys';
import { RateLimitError } from '../utils/errors';

export interface RateLimitConfig {
  limit: number;
  windowSec: number;
}

// Tier definitions from Infrastructure Docs Section 9.1
export const RATE_LIMIT_TIERS: Record<string, RateLimitConfig> = {
  globalIp:     { limit: 100, windowSec: 60 },
  authRegister: { limit: 5,   windowSec: 60 },
  authLogin:    { limit: 10,  windowSec: 60 },
  standard:     { limit: 300, windowSec: 60 },
  analytics:    { limit: 60,  windowSec: 60 },
  sync:         { limit: 10,  windowSec: 60 },
  admin:        { limit: 500, windowSec: 60 },
};

async function slidingWindowCheck(
  identifier: string,
  endpoint: string,
  limit: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const key = CacheKeys.rateLimitSliding(identifier, endpoint);
  const now = Date.now();
  const windowMs = windowSec * 1000;

  const pipeline = sessionRedis.pipeline();
  pipeline.zremrangebyscore(key, 0, now - windowMs);
  pipeline.zadd(key, now, `${now}-${Math.random()}`);
  pipeline.zcard(key);
  pipeline.pexpire(key, windowMs);
  const results = await pipeline.exec();

  const count = (results?.[2]?.[1] as number) ?? 0;
  const allowed = count <= limit;
  const remaining = Math.max(0, limit - count);
  const resetAt = Math.ceil((now + windowMs) / 1000);

  return { allowed, remaining, resetAt };
}

/**
 * Create a rate-limiting middleware for a given tier
 */
export function rateLimit(tier: RateLimitConfig) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const identifier = req.user?.userId || req.ip || 'anonymous';
    const endpoint = `${req.method}:${req.baseUrl}${req.path}`;

    try {
      const { allowed, remaining, resetAt } = await slidingWindowCheck(
        identifier, endpoint, tier.limit, tier.windowSec
      );

      // Always set rate limit headers
      res.set({
        'X-RateLimit-Limit': String(tier.limit),
        'X-RateLimit-Remaining': String(remaining),
        'X-RateLimit-Reset': String(resetAt),
      });

      if (!allowed) {
        res.set('Retry-After', String(tier.windowSec));
        throw new RateLimitError(tier.windowSec);
      }

      next();
    } catch (error) {
      if (error instanceof RateLimitError) {
        return next(error);
      }
      // If Redis is down, allow the request (fail-open)
      next();
    }
  };
}
