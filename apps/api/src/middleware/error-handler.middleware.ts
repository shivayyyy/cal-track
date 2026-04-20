// ============================================================================
// Global Error Handler — standardised error response format
// From Infrastructure Docs Section 8.4 & 10
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { AppError, RateLimitError, ValidationError } from '../utils/errors';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = `req_${randomUUID().replace(/-/g, '').slice(0, 12)}`;

  // Operational errors (we threw them intentionally)
  if (err instanceof AppError) {
    const response: Record<string, unknown> = {
      error: {
        code: err.code,
        message: err.message,
        status: err.statusCode,
        request_id: requestId,
      },
    };

    // Add extra fields for specific error types
    if (err instanceof ValidationError && err.fields) {
      (response.error as Record<string, unknown>).fields = err.fields;
    }

    if (err instanceof RateLimitError) {
      res.set('Retry-After', String(err.retryAfter));
    }

    res.status(err.statusCode).json(response);
    return;
  }

  // Unexpected errors
  console.error(`[${requestId}] Unhandled error:`, err);

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : err.message,
      status: 500,
      request_id: requestId,
    },
  });
}
