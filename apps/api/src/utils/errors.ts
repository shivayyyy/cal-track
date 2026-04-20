// ============================================================================
// Custom Error Classes — standardised error codes from Section 10
// ============================================================================

import { StatusCodes } from 'http-status-codes';

export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public isOperational: boolean;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Missing or invalid authentication', code = 'UNAUTHORIZED') {
    super(message, StatusCodes.UNAUTHORIZED, code);
  }
}

export class TokenExpiredError extends AppError {
  constructor() {
    super('JWT access token has expired', StatusCodes.UNAUTHORIZED, 'TOKEN_EXPIRED');
  }
}

export class TokenBlacklistedError extends AppError {
  constructor() {
    super('Token has been revoked', StatusCodes.UNAUTHORIZED, 'TOKEN_BLACKLISTED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, StatusCodes.FORBIDDEN, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const msg = id
      ? `${resource} with ID ${id} does not exist or is not accessible.`
      : `${resource} does not exist.`;
    super(msg, StatusCodes.NOT_FOUND, `${resource.toUpperCase().replace(/ /g, '_')}_NOT_FOUND`);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: string) {
    super(message, StatusCodes.CONFLICT, code);
  }
}

export class ValidationError extends AppError {
  public fields?: Record<string, string[]>;

  constructor(message: string, fields?: Record<string, string[]>) {
    super(message, StatusCodes.BAD_REQUEST, 'VALIDATION_ERROR');
    this.fields = fields;
  }
}

export class RateLimitError extends AppError {
  public retryAfter: number;

  constructor(retryAfter: number) {
    super('Too many requests', StatusCodes.TOO_MANY_REQUESTS, 'RATE_LIMIT_EXCEEDED');
    this.retryAfter = retryAfter;
  }
}
