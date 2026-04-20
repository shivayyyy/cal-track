// ============================================================================
// Auth Service — JWT access/refresh tokens, bcrypt hashing, Redis blacklist
// ============================================================================

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { env } from '../config/env';
import { sessionRedis } from '../config/redis';
import { CacheKeys } from './cache.keys';

const SALT_ROUNDS = 12;

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  jti: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// ── Password hashing ──────────────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ── Token generation ──────────────────────────────────────────────────────

export function generateTokenPair(userId: string, email: string, role: string): TokenPair {
  const jti = randomUUID();

  const accessToken = jwt.sign(
    { userId, email, role, jti } as TokenPayload,
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRY as any }
  );

  const refreshToken = jwt.sign(
    { userId, email, role, jti: `refresh-${jti}` },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRY as any }
  );

  return { accessToken, refreshToken };
}

// ── Token verification ────────────────────────────────────────────────────

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
}

// ── Token blacklisting (logout / revocation) ──────────────────────────────

export async function blacklistToken(jti: string, expiresInSec: number): Promise<void> {
  const key = CacheKeys.jwtBlacklist(jti);
  await sessionRedis.setex(key, expiresInSec, '1');
}

export async function isTokenBlacklisted(jti: string): Promise<boolean> {
  const key = CacheKeys.jwtBlacklist(jti);
  const result = await sessionRedis.get(key);
  return result !== null;
}

// ── Decode without verify (for getting expiry) ────────────────────────────

export function decodeToken(token: string): jwt.JwtPayload | null {
  return jwt.decode(token) as jwt.JwtPayload | null;
}
