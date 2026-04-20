// ============================================================================
// Auth Controller — register, login, refresh, logout
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import {
  hashPassword, verifyPassword, generateTokenPair,
  verifyRefreshToken, blacklistToken, decodeToken,
} from '../services/auth.service';
import { UnauthorizedError, ConflictError, NotFoundError } from '../utils/errors';

export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, displayName } = req.body;

  // Check existing user
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_CONFLICT');
  }

  const hashedPassword = await hashPassword(password);
  const user = await db.user.create({
    data: { email, password: hashedPassword, displayName },
    select: { id: true, email: true, displayName: true, role: true, createdAt: true },
  });

  const tokens = generateTokenPair(user.id, user.email, user.role);

  res.status(StatusCodes.CREATED).json({
    user: { ...user, hasProfile: false },
    ...tokens,
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, displayName: true, role: true, password: true, profile: { select: { id: true } } },
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await verifyPassword(password, user.password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const tokens = generateTokenPair(user.id, user.email, user.role);

  const { password: _, profile: __, ...safeUser } = user;
  res.json({ user: { ...safeUser, hasProfile: !!user.profile }, ...tokens });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;

  try {
    const payload = verifyRefreshToken(refreshToken);

    // Blacklist old refresh token
    const decoded = decodeToken(refreshToken);
    if (decoded?.exp) {
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await blacklistToken(payload.jti, ttl);
    }

    // Generate new pair
    const tokens = generateTokenPair(payload.userId, payload.email, payload.role);
    res.json(tokens);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  if (req.user) {
    // Blacklist current access token's jti
    const authHeader = req.headers.authorization!;
    const token = authHeader.slice(7);
    const decoded = decodeToken(token);
    if (decoded?.exp) {
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await blacklistToken(req.user.jti, ttl);
    }
  }

  res.status(StatusCodes.NO_CONTENT).send();
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, email: true, displayName: true, role: true, avatarUrl: true, createdAt: true, profile: { select: { id: true } } },
  });

  if (!user) throw new NotFoundError('User');
  const { profile: _, ...safeUser } = user;
  res.json({ ...safeUser, hasProfile: !!user.profile });
}
