// ============================================================================
// Centralised Cache Key Factory — prevents typos, easy refactoring
// Matches Infrastructure Docs Section 3 exactly
// ============================================================================

export const CacheKeys = {
  // ── User ──────────────────────────────────────────────────────────────────
  userProfile:      (userId: string) => `user:profile:${userId}`,
  userStats:        (userId: string) => `user:stats:${userId}`,
  userAchievements: (userId: string) => `user:achievements:${userId}`,
  userAdherence:    (userId: string) => `user:adherence:${userId}`,
  userBody:         (userId: string) => `user:body:${userId}`,

  // ── Planning ──────────────────────────────────────────────────────────────
  weeklyPlan:       (userId: string, weekISO: string) => `plan:week:${userId}:${weekISO}`,
  weeklyVolume:     (userId: string, weekISO: string) => `user:volume:${userId}:${weekISO}`,
  deloadStatus:     (userId: string) => `user:deload:${userId}`,
  // Expires at midnight — auto-clears stale "next session" info when a new day begins
  nextSession:      (userId: string) => `plan:next:${userId}`,

  // ── Today's Health Logs (date-scoped, expire at midnight) ─────────────────
  // Using date in key makes yesterday's cache auto-expire; deletion is O(1), no SCAN needed
  todayWeightLog:   (userId: string, date: string) => `user:body:today:${userId}:${date}`,
  todayWaterLog:    (userId: string, date: string) => `user:water:today:${userId}:${date}`,

  // ── Exercises ─────────────────────────────────────────────────────────────
  exerciseCatalog:  (version: number) => `exercises:catalog:v${version}`,
  exercise:         (exerciseId: string) => `exercise:${exerciseId}`,
  exerciseSearch:   (queryHash: string) => `exercises:search:${queryHash}`,

  // ── Sessions & Performance ────────────────────────────────────────────────
  session:          (sessionId: string) => `session:${sessionId}`,
  exerciseHistory:  (userId: string, exerciseId: string) => `user:history:${userId}:${exerciseId}`,
  recommendation:   (userId: string, exerciseId: string) => `user:recommendation:${userId}:${exerciseId}`,
  progression:      (userId: string, exerciseId: string) => `user:progression:${userId}:${exerciseId}`,

  // ── PRs ───────────────────────────────────────────────────────────────────
  userPRs:          (userId: string) => `user:prs:${userId}`,
  exercisePR:       (userId: string, exerciseId: string) => `user:pr:${userId}:${exerciseId}`,

  // ── Programs ──────────────────────────────────────────────────────────────
  programCatalog:   () => `programs:catalog`,
  program:          (programId: string) => `program:v2:${programId}`,

  // ── Notes ─────────────────────────────────────────────────────────────────
  notesSearch:      (userId: string, queryHash: string) => `user:notes:search:${userId}:${queryHash}`,

  // ── Auth / Security ───────────────────────────────────────────────────────
  jwtBlacklist:     (jti: string) => `auth:blacklist:${jti}`,
  rateLimitSliding: (userId: string, endpoint: string) => `ratelimit:${userId}:${endpoint}`,
  otpCode:          (userId: string, action: string) => `otp:${userId}:${action}`,

  // ── Static content ────────────────────────────────────────────────────────
  achievementDefs:  () => `achievements:definitions`,
};
