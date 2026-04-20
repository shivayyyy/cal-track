// ============================================================================
// Shared Utilities — UUID, ISO week, Epley formula, pagination
// ============================================================================

import { createHash, randomUUID } from 'crypto';

/**
 * Generate a UUID v4
 */
export function generateId(): string {
  return randomUUID();
}

/**
 * Get ISO week start date (Monday) for a given date
 */
export function getWeekStart(date: Date): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setUTCDate(diff);
  d.setUTCHours(12, 0, 0, 0); // Noon UTC ensures Prisma's @db.Date extracts the correct day
  return d;
}

/**
 * Get ISO week string (YYYY-MM-DD of Monday)
 */
export function getISOWeek(date: Date): string {
  return getWeekStart(date).toISOString().slice(0, 10);
}

/**
 * Add days to a date
 */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Days between two dates
 */
export function daysBetween(a: Date, b: Date): number {
  const msPerDay = 86400000;
  return Math.abs(Math.floor((b.getTime() - a.getTime()) / msPerDay));
}

/**
 * Epley formula: estimated 1RM = weight × (1 + reps / 30)
 */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (reps <= 0) return weightKg;
  if (reps === 1) return weightKg;
  return Math.round((weightKg * (1 + reps / 30)) * 100) / 100;
}

/**
 * MD5 hash of a string (first 8 chars — used for cache key hashing)
 */
export function hashQuery(query: string): string {
  return createHash('md5').update(query).digest('hex').slice(0, 8);
}

/**
 * Standard pagination params
 */
export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(query: { page?: string; limit?: string }): PaginationParams {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10)));
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Build paginated response
 */
export function paginatedResponse<T>(data: T[], total: number, pagination: PaginationParams) {
  return {
    data,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
      hasMore: pagination.page * pagination.limit < total,
    },
  };
}

/**
 * Get today's date as YYYY-MM-DD
 */
export function today(): string {
  // Return the correct YYYY-MM-DD for the local machine, regardless of UTC midnight
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the number of seconds until the next UTC midnight.
 * Used as the TTL for day-scoped cache keys that should auto-expire when the day rolls over.
 */
export function secondsUntilMidnightUTC(): number {
  const now = new Date();
  const midnight = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  ));
  return Math.max(60, Math.floor((midnight.getTime() - now.getTime()) / 1000));
}

/**
 * Returns today's UTC date as YYYY-MM-DD string.
 * Used as the date segment in day-scoped cache keys (e.g. todayWeightLog, todayWaterLog, nextSession).
 */
export function todayUTCDateString(): string {
  return new Date().toISOString().slice(0, 10);
}
