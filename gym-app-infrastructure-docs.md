# 🏋️ Personal Gym App — Infrastructure, Caching & Queue Technical Documentation
> Industry-level Redis caching strategy, Redis-powered job queues, and complete API reference.

---

## Table of Contents

1. [Caching Architecture Overview](#1-caching-architecture-overview)
2. [Redis Caching Strategy](#2-redis-caching-strategy)
3. [Cache Key Design System](#3-cache-key-design-system)
4. [Cache Invalidation Strategy](#4-cache-invalidation-strategy)
5. [Redis Queue Architecture (BullMQ)](#5-redis-queue-architecture-bullmq)
6. [Background Job Definitions](#6-background-job-definitions)
7. [Complete API Endpoints Reference](#7-complete-api-endpoints-reference)
8. [Request / Response Contracts](#8-request--response-contracts)
9. [Rate Limiting & Throttling](#9-rate-limiting--throttling)
10. [Error Codes Reference](#10-error-codes-reference)

---

## 1. Caching Architecture Overview

### 1.1 System Diagram with Redis Layers

```
┌─────────────────────────────────────────────────────────────────────┐
│                         MOBILE CLIENT                               │
│  ┌─────────────┐   ┌────────────────┐   ┌───────────────────────┐  │
│  │ SQLite      │   │ In-Memory      │   │ Sync Queue            │  │
│  │ (L0 cache)  │   │ State Store    │   │ (local write buffer)  │  │
│  └──────┬──────┘   └────────────────┘   └───────────┬───────────┘  │
└─────────┼────────────────────────────────────────────┼─────────────┘
          │  HTTPS/TLS                                  │
┌─────────┼────────────────────────────────────────────┼─────────────┐
│         ▼                   BACKEND                  ▼             │
│  ┌─────────────────┐                    ┌─────────────────────────┐ │
│  │  API Gateway    │◄──────────────────►│  Auth Middleware        │ │
│  │  (Node.js)      │                    │  (JWT + Redis sessions) │ │
│  └────────┬────────┘                    └─────────────────────────┘ │
│           │                                                          │
│  ┌────────▼────────────────────────────────────────────────────────┐│
│  │                    REDIS CLUSTER                                 ││
│  │                                                                  ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  ││
│  │  │  Cache DB    │  │  Queue DB    │  │  Session / Rate DB   │  ││
│  │  │  (DB 0)      │  │  (DB 1)      │  │  (DB 2)              │  ││
│  │  │              │  │              │  │                      │  ││
│  │  │ • user data  │  │ • BullMQ     │  │ • JWT blacklist      │  ││
│  │  │ • exercises  │  │   queues     │  │ • rate limit counters│  ││
│  │  │ • weekly plan│  │ • delayed    │  │ • session tokens     │  ││
│  │  │ • analytics  │  │   jobs       │  │ • OTP codes          │  ││
│  │  │ • PRs        │  │ • cron jobs  │  │                      │  ││
│  │  └──────────────┘  └──────────────┘  └──────────────────────┘  ││
│  └──────────────────────────┬───────────────────────────────────────┘│
│                             │                                         │
│  ┌──────────────────────────▼───────────────────────────────────────┐│
│  │                   Business Logic Layer                            ││
│  │  Planning Engine  |  Overload Engine  |  Analytics Engine        ││
│  └──────────────────────────┬───────────────────────────────────────┘│
│                             │                                         │
│  ┌──────────────────────────▼───────────────────────────────────────┐│
│  │                      PostgreSQL (primary)                         ││
│  │              Source of truth for all persisted data               ││
│  └───────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

### 1.2 Caching Tiers

| Tier | Location | Technology | Latency | Purpose |
|---|---|---|---|---|
| **L0** | Mobile device | SQLite | ~0ms | Offline-first local reads/writes |
| **L1** | Server process | In-process LRU | ~0.1ms | Hot path: exercise library, static config |
| **L2** | Redis cluster | Redis (DB 0) | ~1–3ms | User-scoped data, computed aggregates |
| **L3** | PostgreSQL | DB query | ~5–50ms | Source of truth, cache miss fallback |

---

## 2. Redis Caching Strategy

### 2.1 Cache Categories & TTL Matrix

| Category | Key Pattern | TTL | Invalidation Trigger |
|---|---|---|---|
| User profile | `user:profile:{userId}` | 30 min | Profile PATCH |
| User dashboard stats | `user:stats:{userId}` | 5 min | Session completed |
| Weekly plan | `plan:week:{userId}:{weekISO}` | 1 hr | Schedule mutation |
| Exercise library (full) | `exercises:catalog:v{version}` | 24 hr | Admin exercise update |
| Exercise detail | `exercise:{exerciseId}` | 6 hr | Exercise update |
| Exercise search results | `exercises:search:{hash}` | 15 min | Exercise catalog update |
| Personal records | `user:prs:{userId}` | 10 min | New PR detected |
| PR for one exercise | `user:pr:{userId}:{exerciseId}` | 10 min | New PR for that exercise |
| Exercise history | `user:history:{userId}:{exerciseId}` | 5 min | Session set logged |
| Weekly volume | `user:volume:{userId}:{weekISO}` | 15 min | Session completed |
| Lift progression data | `user:progression:{userId}:{exerciseId}` | 30 min | Session completed |
| Adherence rate | `user:adherence:{userId}` | 1 hr | Session status updated |
| Session detail | `session:{sessionId}` | 2 hr | Session updated |
| Overload recommendation | `user:recommendation:{userId}:{exerciseId}` | 2 hr | New session logged |
| Program list | `programs:catalog` | 12 hr | Admin program update |
| Program detail | `program:{programId}` | 12 hr | Admin program update |
| Notes search | `user:notes:search:{userId}:{hash}` | 5 min | Note created/updated/deleted |
| Achievement definitions | `achievements:definitions` | 24 hr | Admin update |
| User achievements | `user:achievements:{userId}` | 30 min | Achievement unlocked |
| Deload status | `user:deload:{userId}` | 1 hr | Session performance recorded |
| Body stats | `user:body:{userId}` | 30 min | New body log entry |
| JWT blacklist | `auth:blacklist:{jti}` | Token expiry | Logout / token revocation |
| Rate limit counter | `ratelimit:{userId}:{endpoint}` | 1 min (sliding) | Rolling window |

### 2.2 Redis Connection Configuration

```typescript
// config/redis.ts
import { Redis, Cluster } from 'ioredis';

// Production: Redis Cluster (3 primary + 3 replica nodes)
export const cacheRedis = new Cluster(
  [
    { host: process.env.REDIS_CACHE_HOST_1, port: 6379 },
    { host: process.env.REDIS_CACHE_HOST_2, port: 6379 },
    { host: process.env.REDIS_CACHE_HOST_3, port: 6379 },
  ],
  {
    redisOptions: {
      db: 0,
      password: process.env.REDIS_PASSWORD,
      tls: { rejectUnauthorized: true },
      connectTimeout: 5000,
      commandTimeout: 2000,
      retryStrategy: (times) => Math.min(times * 100, 3000),
      enableReadyCheck: true,
      maxRetriesPerRequest: 3,
    },
    enableOfflineQueue: false,        // fail fast on disconnect
    scaleReads: 'slave',              // read replicas handle cache reads
    clusterRetryStrategy: (times) => Math.min(times * 200, 5000),
  }
);

export const queueRedis = new Redis({
  host: process.env.REDIS_QUEUE_HOST,
  port: 6379,
  db: 1,
  password: process.env.REDIS_PASSWORD,
  tls: { rejectUnauthorized: true },
  maxRetriesPerRequest: null,         // required by BullMQ
  enableReadyCheck: false,            // required by BullMQ
});

export const sessionRedis = new Redis({
  host: process.env.REDIS_SESSION_HOST,
  port: 6379,
  db: 2,
  password: process.env.REDIS_PASSWORD,
  tls: { rejectUnauthorized: true },
  maxRetriesPerRequest: 3,
});
```

### 2.3 Cache Service Implementation

```typescript
// services/cache.service.ts
import { cacheRedis } from '../config/redis';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const COMPRESSION_THRESHOLD_BYTES = 1024; // compress payloads > 1KB

export class CacheService {

  // ── Core get/set with optional compression ────────────────────────

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await cacheRedis.getBuffer(key);
      if (!raw) return null;

      // Check for compression header (first 2 bytes = 0x1f 0x8b = gzip magic)
      if (raw[0] === 0x1f && raw[1] === 0x8b) {
        const decompressed = await gunzipAsync(raw);
        return JSON.parse(decompressed.toString('utf8'));
      }
      return JSON.parse(raw.toString('utf8'));
    } catch {
      return null; // cache miss on any error — never throw
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      const json = JSON.stringify(value);
      if (Buffer.byteLength(json) > COMPRESSION_THRESHOLD_BYTES) {
        const compressed = await gzipAsync(json);
        await cacheRedis.setex(key, ttlSeconds, compressed);
      } else {
        await cacheRedis.setex(key, ttlSeconds, json);
      }
    } catch {
      // never throw from cache writes
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (!keys.length) return;
    try {
      await cacheRedis.del(...keys);
    } catch { /* silent */ }
  }

  async delPattern(pattern: string): Promise<void> {
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await cacheRedis.scan(
          cursor, 'MATCH', pattern, 'COUNT', 200
        );
        if (keys.length) await cacheRedis.del(...keys);
        cursor = nextCursor;
      } while (cursor !== '0');
    } catch { /* silent */ }
  }

  // ── Read-through helper ────────────────────────────────────────────

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetchFn: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await fetchFn();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  // ── Atomic increment (rate limiting, counters) ─────────────────────

  async increment(key: string, ttlSeconds: number): Promise<number> {
    const pipeline = cacheRedis.pipeline();
    pipeline.incr(key);
    pipeline.expire(key, ttlSeconds, 'NX'); // only set TTL on first increment
    const results = await pipeline.exec();
    return results?.[0]?.[1] as number ?? 0;
  }

  // ── Hash operations (user sessions, partial object updates) ─────────

  async hset(key: string, field: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await cacheRedis.hset(key, field, JSON.stringify(value));
    if (ttlSeconds) await cacheRedis.expire(key, ttlSeconds);
  }

  async hget<T>(key: string, field: string): Promise<T | null> {
    const raw = await cacheRedis.hget(key, field);
    return raw ? JSON.parse(raw) : null;
  }

  // ── List operations (recent activity feed) ──────────────────────────

  async lpush(key: string, value: unknown, maxLength: number, ttlSeconds: number): Promise<void> {
    const pipeline = cacheRedis.pipeline();
    pipeline.lpush(key, JSON.stringify(value));
    pipeline.ltrim(key, 0, maxLength - 1);
    pipeline.expire(key, ttlSeconds);
    await pipeline.exec();
  }

  // ── Tag-based invalidation via Redis Sets ────────────────────────────

  async tagKeys(tag: string, ...keys: string[]): Promise<void> {
    await cacheRedis.sadd(`tag:${tag}`, ...keys);
    await cacheRedis.expire(`tag:${tag}`, 86400); // tags live 24h
  }

  async invalidateTag(tag: string): Promise<void> {
    const keys = await cacheRedis.smembers(`tag:${tag}`);
    if (keys.length) await this.del(...keys, `tag:${tag}`);
  }
}

export const cache = new CacheService();
```

### 2.4 Domain-Specific Cache Helpers

```typescript
// services/cache.keys.ts — Centralised key factory (prevents typos, easy refactoring)

export const CacheKeys = {

  // ── User ──────────────────────────────────────────────────────────
  userProfile:      (userId: string) => `user:profile:${userId}`,
  userStats:        (userId: string) => `user:stats:${userId}`,
  userAchievements: (userId: string) => `user:achievements:${userId}`,
  userAdherence:    (userId: string) => `user:adherence:${userId}`,
  userBody:         (userId: string) => `user:body:${userId}`,

  // ── Planning ──────────────────────────────────────────────────────
  weeklyPlan:       (userId: string, weekISO: string) => `plan:week:${userId}:${weekISO}`,
  weeklyVolume:     (userId: string, weekISO: string) => `user:volume:${userId}:${weekISO}`,
  deloadStatus:     (userId: string) => `user:deload:${userId}`,

  // ── Exercises ─────────────────────────────────────────────────────
  exerciseCatalog:  (version: number) => `exercises:catalog:v${version}`,
  exercise:         (exerciseId: string) => `exercise:${exerciseId}`,
  exerciseSearch:   (queryHash: string) => `exercises:search:${queryHash}`,

  // ── Sessions & Performance ───────────────────────────────────────
  session:          (sessionId: string) => `session:${sessionId}`,
  exerciseHistory:  (userId: string, exerciseId: string) => `user:history:${userId}:${exerciseId}`,
  recommendation:   (userId: string, exerciseId: string) => `user:recommendation:${userId}:${exerciseId}`,
  progression:      (userId: string, exerciseId: string) => `user:progression:${userId}:${exerciseId}`,

  // ── PRs ───────────────────────────────────────────────────────────
  userPRs:          (userId: string) => `user:prs:${userId}`,
  exercisePR:       (userId: string, exerciseId: string) => `user:pr:${userId}:${exerciseId}`,

  // ── Programs ──────────────────────────────────────────────────────
  programCatalog:   () => `programs:catalog`,
  program:          (programId: string) => `program:${programId}`,

  // ── Notes ─────────────────────────────────────────────────────────
  notesSearch:      (userId: string, queryHash: string) => `user:notes:search:${userId}:${queryHash}`,

  // ── Auth / Security ───────────────────────────────────────────────
  jwtBlacklist:     (jti: string) => `auth:blacklist:${jti}`,
  rateLimitSliding: (userId: string, endpoint: string) => `ratelimit:${userId}:${endpoint}`,
  otpCode:          (userId: string, action: string) => `otp:${userId}:${action}`,

  // ── Static content ────────────────────────────────────────────────
  achievementDefs:  () => `achievements:definitions`,
};
```

### 2.5 Cache-Aside Pattern: Weekly Plan

```typescript
// Example of full cache-aside with write-through on mutation

export class PlanService {

  async getWeeklyPlan(userId: string, weekStart: Date): Promise<ScheduledWorkout[]> {
    const weekISO = weekStart.toISOString().slice(0, 10);
    const key = CacheKeys.weeklyPlan(userId, weekISO);

    return cache.getOrSet(key, 3600, async () => {
      // L3: fetch from PostgreSQL
      return db.scheduledWorkouts.findMany({
        where: { user_id: userId, scheduled_date: { gte: weekStart, lt: addDays(weekStart, 7) } },
        include: { routine: { include: { exercises: { include: { exercise: true } } } } },
        orderBy: { scheduled_date: 'asc' },
      });
    });
  }

  async updateScheduledWorkout(id: string, userId: string, data: Partial<ScheduledWorkout>): Promise<void> {
    // Write to DB first
    const updated = await db.scheduledWorkouts.update({ where: { id }, data });

    // Write-through: update cache immediately
    const weekISO = updated.scheduled_date.toISOString().slice(0, 10);
    await cache.del(
      CacheKeys.weeklyPlan(userId, weekISO),
      CacheKeys.userStats(userId),
      CacheKeys.userAdherence(userId),
      CacheKeys.weeklyVolume(userId, weekISO),
    );
  }
}
```

### 2.6 Cache Stampede Prevention

High-traffic endpoints (exercise catalog, program list) use probabilistic early expiry to prevent the thundering herd when TTL expires:

```typescript
// services/cache.service.ts — Probabilistic Early Recomputation (XFetch algorithm)
async getOrSetXFetch<T>(
  key: string,
  ttlSeconds: number,
  fetchFn: () => Promise<T>,
  beta: number = 1.0   // higher = more eager recomputation
): Promise<T> {
  const now = Date.now() / 1000;
  const raw = await cacheRedis.get(`${key}:meta`);

  if (raw) {
    const meta = JSON.parse(raw) as { expiry: number; delta: number };
    const earlyRecompute = now - meta.delta * beta * Math.log(Math.random());
    if (earlyRecompute < meta.expiry) {
      const cached = await this.get<T>(key);
      if (cached !== null) return cached;
    }
  }

  const start = Date.now();
  const value = await fetchFn();
  const delta = (Date.now() - start) / 1000; // compute time in seconds

  await Promise.all([
    this.set(key, value, ttlSeconds),
    cacheRedis.setex(
      `${key}:meta`,
      ttlSeconds,
      JSON.stringify({ expiry: now + ttlSeconds, delta })
    ),
  ]);

  return value;
}
```

### 2.7 L1 In-Process Cache (Exercise Library)

The exercise library (≈ 500 records, rarely mutated) is held in an in-process LRU to save Redis round-trips on the hot path:

```typescript
// services/exercise.cache.ts
import { LRUCache } from 'lru-cache';

const l1ExerciseCache = new LRUCache<string, Exercise>({
  max: 1000,          // max 1000 exercise objects
  ttl: 1000 * 60 * 60 * 6,   // 6 hours
  allowStale: true,   // serve stale on miss while revalidating
});

export async function getExercise(exerciseId: string): Promise<Exercise> {
  // L1 hit
  const l1 = l1ExerciseCache.get(exerciseId);
  if (l1) return l1;

  // L2 hit
  const l2 = await cache.get<Exercise>(CacheKeys.exercise(exerciseId));
  if (l2) {
    l1ExerciseCache.set(exerciseId, l2);
    return l2;
  }

  // L3 — DB
  const ex = await db.exercises.findUniqueOrThrow({ where: { id: exerciseId } });
  l1ExerciseCache.set(exerciseId, ex);
  await cache.set(CacheKeys.exercise(exerciseId), ex, 21600); // 6h
  return ex;
}

// Called by admin exercise update
export function invalidateExerciseL1(exerciseId: string): void {
  l1ExerciseCache.delete(exerciseId);
}
```

---

## 3. Cache Key Design System

### 3.1 Key Naming Convention

```
{namespace}:{resource}:{identifier}[:{sub-identifier}]
```

All keys follow these rules:
- Lowercase, colon-separated namespaces
- UUIDs used as identifiers (no user-guessable numeric IDs in keys)
- Variant keys include a hash suffix for parameterised queries (`md5(JSON.stringify(params))`)
- Version suffixes (`v1`, `v2`) used on global shared caches to allow atomic cache busting

### 3.2 Key Size Budget

| Key Component | Max Length |
|---|---|
| Namespace | 20 chars |
| Resource | 20 chars |
| UUID identifier | 36 chars |
| Query hash | 8 chars (MD5 prefix) |
| **Total target** | **< 100 chars** |

---

## 4. Cache Invalidation Strategy

### 4.1 Invalidation Map (Event → Keys to Purge)

| Event | Keys Invalidated |
|---|---|
| `user.profile.updated` | `user:profile:{uid}`, `user:stats:{uid}` |
| `session.completed` | `user:stats:{uid}`, `plan:week:{uid}:{week}`, `user:volume:{uid}:{week}`, `user:adherence:{uid}`, `user:deload:{uid}` |
| `session_set.logged` | `user:history:{uid}:{exId}`, `user:recommendation:{uid}:{exId}`, `session:{sessionId}` |
| `pr.updated` | `user:prs:{uid}`, `user:pr:{uid}:{exId}`, `user:stats:{uid}` |
| `exercise.updated` (admin) | `exercise:{exId}`, `exercises:catalog:v*` (version bump), L1 invalidate |
| `routine.updated` | `plan:week:{uid}:{week}` for all affected users |
| `note.mutated` | `user:notes:search:{uid}:*` (pattern delete) |
| `achievement.unlocked` | `user:achievements:{uid}`, `user:stats:{uid}` |
| `enrollment.updated` | `plan:week:{uid}:{week}`, `user:deload:{uid}` |
| `body_log.created` | `user:body:{uid}`, `user:stats:{uid}` |
| `goal.updated` | `user:stats:{uid}` |
| `logout` | `auth:blacklist:{jti}` (add to set with TTL = remaining token lifetime) |

### 4.2 Invalidation via Domain Events

```typescript
// events/cache-invalidation.handler.ts
import { EventEmitter } from 'events';
import { cache, CacheKeys } from '../services';

export const domainEvents = new EventEmitter();

domainEvents.on('session.completed', async ({ userId, sessionId, weekISO }) => {
  await Promise.all([
    cache.del(
      CacheKeys.userStats(userId),
      CacheKeys.weeklyPlan(userId, weekISO),
      CacheKeys.weeklyVolume(userId, weekISO),
      CacheKeys.userAdherence(userId),
      CacheKeys.deloadStatus(userId),
      CacheKeys.session(sessionId),
    ),
  ]);
});

domainEvents.on('set.logged', async ({ userId, exerciseId, sessionId }) => {
  await cache.del(
    CacheKeys.exerciseHistory(userId, exerciseId),
    CacheKeys.recommendation(userId, exerciseId),
    CacheKeys.session(sessionId),
  );
});

domainEvents.on('pr.updated', async ({ userId, exerciseId }) => {
  await cache.del(
    CacheKeys.userPRs(userId),
    CacheKeys.exercisePR(userId, exerciseId),
    CacheKeys.userStats(userId),
  );
});

domainEvents.on('exercise.updated', async ({ exerciseId, catalogVersion }) => {
  invalidateExerciseL1(exerciseId);
  await cache.del(
    CacheKeys.exercise(exerciseId),
    CacheKeys.exerciseCatalog(catalogVersion - 1), // bust previous version
  );
});

domainEvents.on('note.mutated', async ({ userId }) => {
  await cache.delPattern(`user:notes:search:${userId}:*`);
});
```

### 4.3 Cache Versioning for Global Resources

```typescript
// For exercise catalog and program catalog — use a version counter in Redis
// so all instances bust their in-process L1 atomically via a single key

export async function bumpExerciseCatalogVersion(): Promise<number> {
  return cacheRedis.incr('meta:exercise_catalog_version');
}

export async function getCurrentExerciseCatalogVersion(): Promise<number> {
  const v = await cacheRedis.get('meta:exercise_catalog_version');
  return v ? parseInt(v, 10) : 1;
}
```

---

## 5. Redis Queue Architecture (BullMQ)

All background processing uses **BullMQ** backed exclusively by Redis (DB 1). No SQS, RabbitMQ, or any other queue technology is used.

### 5.1 Queue Topology

```
Redis DB 1
│
├── Queue: session-post-processing       (concurrency: 10, per worker)
│     └── Job: analyze-session
│     └── Job: check-achievements
│     └── Job: detect-pr
│
├── Queue: notifications                 (concurrency: 20)
│     └── Job: pr-notification
│     └── Job: deload-suggestion
│     └── Job: weekly-summary
│     └── Job: goal-achieved
│     └── Job: streak-milestone
│
├── Queue: analytics                     (concurrency: 5)
│     └── Job: update-adherence-rate
│     └── Job: update-performance-trend
│     └── Job: compute-weekly-volume
│
├── Queue: planning                      (concurrency: 5)
│     └── Job: generate-next-week
│     └── Job: check-deload-needed
│     └── Job: handle-missed-session
│
├── Queue: sync                          (concurrency: 50)
│     └── Job: flush-sync-batch
│
└── Queue: maintenance                   (concurrency: 2)
      └── Job: cleanup-old-sessions      (CRON: daily 02:00 UTC)
      └── Job: recompute-stats           (CRON: daily 03:00 UTC)
      └── Job: send-weekly-summaries     (CRON: Mon 06:00 UTC)
      └── Job: check-all-deloads         (CRON: Sun 20:00 UTC)
      └── Job: expire-stale-plans        (CRON: daily 01:00 UTC)
```

### 5.2 Queue Configuration

```typescript
// queues/index.ts
import { Queue, Worker, QueueEvents } from 'bullmq';
import { queueRedis } from '../config/redis';

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 },
  removeOnComplete: { age: 60 * 60 * 24 * 7, count: 1000 }, // keep 7 days
  removeOnFail: { age: 60 * 60 * 24 * 30 },                 // keep failures 30 days
};

export const sessionQueue = new Queue('session-post-processing', {
  connection: queueRedis,
  defaultJobOptions,
});

export const notificationQueue = new Queue('notifications', {
  connection: queueRedis,
  defaultJobOptions: { ...defaultJobOptions, attempts: 5 },
});

export const analyticsQueue = new Queue('analytics', {
  connection: queueRedis,
  defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
});

export const planningQueue = new Queue('planning', {
  connection: queueRedis,
  defaultJobOptions,
});

export const syncQueue = new Queue('sync', {
  connection: queueRedis,
  defaultJobOptions: { attempts: 5, backoff: { type: 'fixed', delay: 1000 } },
});

export const maintenanceQueue = new Queue('maintenance', {
  connection: queueRedis,
  defaultJobOptions: { attempts: 1 },
});
```

### 5.3 Job Producer — Session Completion

```typescript
// Called immediately after session.completed event
export async function enqueueSessionPostProcessing(
  sessionId: string,
  userId: string
): Promise<void> {
  await sessionQueue.add(
    'analyze-session',
    { sessionId, userId },
    { priority: 1 }
  );

  await sessionQueue.add(
    'check-achievements',
    { sessionId, userId },
    { delay: 2000, priority: 2 }  // 2s after analyze-session
  );

  // Update analytics asynchronously (not latency-critical)
  await analyticsQueue.add('update-adherence-rate', { userId });
  await analyticsQueue.add('update-performance-trend', { userId });
}
```

---

## 6. Background Job Definitions

### 6.1 Job: `analyze-session`

**Queue:** `session-post-processing`
**Trigger:** Session marked `is_completed = true`
**Concurrency:** 10

**Responsibilities:**
- Runs `analyzeSessionPerformance(sessionId)` for all exercises in the session
- Writes `exercise_performance_history` rows
- Generates and caches `recommendation` per exercise
- Emits `set.logged` and `session.completed` domain events for cache invalidation

```typescript
sessionWorker.process('analyze-session', 10, async (job) => {
  const { sessionId, userId } = job.data;
  await analyzeSessionPerformance(sessionId);

  domainEvents.emit('session.completed', {
    userId,
    sessionId,
    weekISO: getISOWeek(new Date()),
  });
});
```

### 6.2 Job: `check-achievements`

**Queue:** `session-post-processing`
**Trigger:** After `analyze-session` completes
**Concurrency:** 10

**Responsibilities:**
- Loads all `achievement_definitions` (from L2 cache)
- Evaluates each condition against user's current stats
- Inserts `user_achievements` rows for newly earned badges
- Emits `achievement.unlocked` for any new achievements
- Enqueues `goal-achieved` notification if goal met

```typescript
sessionWorker.process('check-achievements', 10, async (job) => {
  const { userId, sessionId } = job.data;
  const defs = await cache.getOrSet(
    CacheKeys.achievementDefs(), 86400,
    () => db.achievement_definitions.findMany()
  );
  const userStats = await getUserStats(userId);
  const alreadyEarned = await db.user_achievements.findMany({ where: { user_id: userId } });
  const earned = new Set(alreadyEarned.map(a => a.achievement_id));

  for (const def of defs) {
    if (earned.has(def.id)) continue;
    if (evaluateAchievementCondition(def.condition, userStats)) {
      await db.user_achievements.create({ data: { user_id: userId, achievement_id: def.id } });
      domainEvents.emit('achievement.unlocked', { userId, achievementId: def.id });
      await notificationQueue.add('goal-achieved', { userId, achievementSlug: def.slug });
    }
  }
});
```

### 6.3 Job: `update-adherence-rate`

**Queue:** `analytics`
**Trigger:** Session completed, session status changed
**Concurrency:** 5

**Responsibilities:**
- Runs the 4-week adherence SQL query
- Writes result to `user_profiles.adherence_rate`
- Invalidates `user:adherence:{userId}` and `user:profile:{userId}` cache

### 6.4 Job: `update-performance-trend`

**Queue:** `analytics`
**Trigger:** Session post-processing complete
**Concurrency:** 5

**Responsibilities:**
- Compares average estimated 1RM over the last 4 weeks vs previous 4 weeks
- Writes `improving | stable | declining` to `user_profiles.performance_trend`
- Invalidates `user:profile:{userId}` cache

### 6.5 Job: `check-deload-needed`

**Queue:** `planning`
**Trigger:** End of each program week (Sunday night)
**Also runs:** As part of `check-all-deloads` maintenance cron
**Concurrency:** 5

**Responsibilities:**
- Runs `checkDeloadNeeded(userId, enrollmentId)` — checks scheduled deload, performance decline, and fatigue signals
- If deload needed: applies `applyDeloadToWeek()` to next week's `scheduled_workouts`
- Enqueues `deload-suggestion` push notification
- Writes result to `user:deload:{userId}` cache (1h TTL)

### 6.6 Job: `generate-next-week`

**Queue:** `planning`
**Trigger:** When current week's last session is completed OR Sunday at 20:00 UTC
**Concurrency:** 5

**Responsibilities:**
- Increments `user_program_enrollments.current_week`
- Loads `program_days` for the new week
- Runs the full weekly planner engine (Section 5.1 of base docs)
- Inserts new `scheduled_workouts` rows for the upcoming week
- Runs constraint validation — auto-fixes violations
- Invalidates weekly plan cache for the new week

### 6.7 Job: `handle-missed-session`

**Queue:** `planning`
**Trigger:** Daily cron at 00:01 UTC
**Concurrency:** 5

**Responsibilities:**
- Queries all `scheduled_workouts` where `status = 'planned'` AND `scheduled_date < today()`
- For each: marks as `'skipped'` if user has not responded to a prior prompt
- Updates adherence rate accordingly
- Enqueues a push notification offering to reschedule

### 6.8 Job: `send-weekly-summaries`

**Queue:** `notifications` (triggered by `maintenance` cron)
**Trigger:** Every Monday at 06:00 UTC
**Concurrency:** 20

**Responsibilities:**
- For each user active in the last 7 days:
  - Computes: sessions completed, total volume, new PRs, streak, best lifts
  - Sends push notification and/or in-app summary card
  - Writes summary payload to `user:stats:{userId}` cache

### 6.9 Job: `flush-sync-batch`

**Queue:** `sync`
**Trigger:** Mobile client calls `POST /sync`
**Concurrency:** 50

**Responsibilities:**
- Receives batch of `sync_queue` records from device
- Validates and deduplicates each record
- Applies operations in dependency order (sessions before sets before notes)
- Conflicts resolved by `updated_at` timestamp — server wins on tie
- Returns `{ applied: number, conflicts: SyncConflict[] }`

```typescript
syncWorker.process('flush-sync-batch', 50, async (job) => {
  const { userId, records } = job.data;

  // Sort by dependency: sessions → session_exercises → session_sets → notes
  const ordered = topologicalSort(records);

  const results = [];
  for (const record of ordered) {
    try {
      const result = await applyRecord(userId, record);
      results.push({ id: record.id, status: 'applied' });

      // Emit domain event per record type
      if (record.table_name === 'workout_sessions' && record.operation === 'UPDATE') {
        const payload = JSON.parse(record.payload);
        if (payload.is_completed) {
          await sessionQueue.add('analyze-session', { sessionId: record.record_id, userId });
        }
      }
    } catch (err) {
      results.push({ id: record.id, status: 'conflict', error: err.message });
    }
  }

  return results;
});
```

### 6.10 Job: `cleanup-old-sessions` (Maintenance Cron)

**Queue:** `maintenance`
**Schedule:** `0 2 * * *` (02:00 UTC daily)
**Concurrency:** 2

**Responsibilities:**
- Deletes `sync_queue` records with `synced_at` older than 30 days
- Marks `workout_sessions` with `is_completed = false` and `started_at` older than 48h as abandoned
- Purges orphaned `session_exercises` with no parent session

### 6.11 Cron Job Registration

```typescript
// queues/cron.ts
import { maintenanceQueue, planningQueue, notificationQueue } from './index';

export async function registerCronJobs(): Promise<void> {
  // Remove existing repeatable jobs first to avoid duplicates on restart
  await maintenanceQueue.removeRepeatable('cleanup-old-sessions', { cron: '0 2 * * *' });
  await maintenanceQueue.removeRepeatable('recompute-stats',       { cron: '0 3 * * *' });
  await maintenanceQueue.removeRepeatable('expire-stale-plans',    { cron: '0 1 * * *' });
  await maintenanceQueue.removeRepeatable('check-all-deloads',     { cron: '0 20 * * 0' });
  await notificationQueue.removeRepeatable('send-weekly-summaries', { cron: '0 6 * * 1' });
  await planningQueue.removeRepeatable('generate-all-next-weeks',  { cron: '0 21 * * 0' });

  await maintenanceQueue.add('cleanup-old-sessions', {}, { repeat: { cron: '0 2 * * *' } });
  await maintenanceQueue.add('recompute-stats',       {}, { repeat: { cron: '0 3 * * *' } });
  await maintenanceQueue.add('expire-stale-plans',    {}, { repeat: { cron: '0 1 * * *' } });
  await maintenanceQueue.add('check-all-deloads',     {}, { repeat: { cron: '0 20 * * 0' } });
  await notificationQueue.add('send-weekly-summaries', {}, { repeat: { cron: '0 6 * * 1' } });
  await planningQueue.add('generate-all-next-weeks',  {}, { repeat: { cron: '0 21 * * 0' } });
}
```

---

## 7. Complete API Endpoints Reference

> **Base URL:** `https://api.gymapp.io/v1`
> **Auth:** All endpoints except `/auth/*` require `Authorization: Bearer <JWT>` header.
> **Format:** All requests and responses are `application/json`.

---

### 7.1 Authentication

| Method | Endpoint | Description | Auth Required | Rate Limit |
|---|---|---|---|---|
| `POST` | `/auth/register` | Create new account | ✗ | 5/min |
| `POST` | `/auth/login` | Obtain JWT access + refresh token | ✗ | 10/min |
| `POST` | `/auth/refresh` | Rotate access token using refresh token | ✗ | 20/min |
| `DELETE` | `/auth/logout` | Blacklist current JWT (Redis) | ✓ | 10/min |
| `POST` | `/auth/forgot-password` | Send password reset OTP | ✗ | 3/min |
| `POST` | `/auth/reset-password` | Validate OTP and set new password | ✗ | 5/min |
| `GET` | `/auth/me` | Decode token and return user identity | ✓ | 60/min |

---

### 7.2 Users & Profiles

| Method | Endpoint | Description | Cache | Invalidated By |
|---|---|---|---|---|
| `GET` | `/users/me` | Current user + full profile | `user:profile:{uid}` 30m | Profile update |
| `PATCH` | `/users/me` | Update display name / avatar | — | Purges profile cache |
| `PATCH` | `/users/me/profile` | Update fitness profile fields | — | Purges profile cache |
| `GET` | `/users/me/stats` | Dashboard stats (streak, PRs, sessions, adherence) | `user:stats:{uid}` 5m | Session complete, PR |
| `DELETE` | `/users/me` | Delete account and all data | — | — |

---

### 7.3 Exercises

| Method | Endpoint | Description | Cache | Notes |
|---|---|---|---|---|
| `GET` | `/exercises` | Paginated list with filters | `exercises:catalog:v{N}` 24h | Filters: `?muscle=`, `?pattern=`, `?equipment=`, `?level=`, `?goal=`, `?q=` |
| `GET` | `/exercises/search` | Full-text search | `exercises:search:{hash}` 15m | `?q=` required; hash = md5(query+filters) |
| `GET` | `/exercises/:id` | Exercise detail + user stats for that exercise | `exercise:{id}` 6h | Includes `form_cues`, `instructions`, user's PRs |
| `GET` | `/exercises/:id/history` | User's performance history for one exercise | `user:history:{uid}:{id}` 5m | `?limit=`, `?from=`, `?to=` |
| `GET` | `/exercises/:id/suggestion` | Next-session weight & rep suggestion | `user:recommendation:{uid}:{id}` 2h | Uses overload engine output |
| `POST` | `/exercises` | Create custom exercise | — | Writes to DB; invalidates catalog |
| `PATCH` | `/exercises/:id` | Update custom exercise (own only) | — | Invalidates `exercise:{id}` |
| `DELETE` | `/exercises/:id` | Delete custom exercise (own only) | — | Invalidates `exercise:{id}` |

---

### 7.4 Routines

| Method | Endpoint | Description | Notes |
|---|---|---|---|
| `GET` | `/routines` | All user's routines | `?include_system=true` to include templates |
| `POST` | `/routines` | Create new routine | |
| `GET` | `/routines/:id` | Routine detail with ordered exercises | |
| `PATCH` | `/routines/:id` | Update routine metadata | |
| `DELETE` | `/routines/:id` | Delete routine | Cascades to `routine_exercises` |
| `POST` | `/routines/:id/exercises` | Add exercise to routine | Body: `{ exercise_id, position, target_sets, target_reps, rest_sec, superset_group }` |
| `PATCH` | `/routines/:id/exercises/:exId` | Update exercise config in routine | Update sets, reps, rest, coach note, position |
| `DELETE` | `/routines/:id/exercises/:exId` | Remove exercise from routine | Re-orders remaining exercises |
| `POST` | `/routines/:id/exercises/reorder` | Bulk reorder exercises | Body: `{ order: [exId1, exId2, ...] }` |
| `POST` | `/routines/:id/duplicate` | Clone a routine | Returns new routine |

---

### 7.5 Programs & Enrollment

| Method | Endpoint | Description | Cache |
|---|---|---|---|
| `GET` | `/programs` | Browse all system programs | `programs:catalog` 12h |
| `GET` | `/programs/:id` | Program detail with weeks and days | `program:{id}` 12h |
| `GET` | `/programs/suggest` | Recommended program for current user profile | `user:profile:{uid}` read-through |
| `POST` | `/programs/:id/enroll` | Enroll in a program | Triggers `generate-next-week` job |
| `GET` | `/programs/enrollment` | Current active enrollment | |
| `PATCH` | `/programs/enrollment` | Update enrollment (e.g. jump to specific week) | Invalidates `plan:week:*` |
| `DELETE` | `/programs/enrollment` | Unenroll from current program | |

---

### 7.6 Weekly Plan & Schedule

| Method | Endpoint | Description | Cache |
|---|---|---|---|
| `GET` | `/plan/week` | This week's scheduled workouts | `plan:week:{uid}:{weekISO}` 1h |
| `GET` | `/plan/week?date=YYYY-MM-DD` | Any specific week (ISO week start) | `plan:week:{uid}:{weekISO}` 1h |
| `GET` | `/plan/day?date=YYYY-MM-DD` | Single day's scheduled workout | Read from week cache |
| `POST` | `/plan/schedule` | Manually schedule a workout on a date | Invalidates week cache |
| `PATCH` | `/plan/schedule/:id` | Update a scheduled workout (reschedule, change status) | Invalidates week + adherence cache |
| `DELETE` | `/plan/schedule/:id` | Remove a scheduled workout | Invalidates week cache |
| `POST` | `/plan/schedule/:id/skip` | Mark as skipped | Enqueues `handle-missed-session` |
| `POST` | `/plan/validate` | Validate a proposed week against constraint rules | No cache — returns violations |
| `GET` | `/plan/deload-status` | Check if deload is recommended this week | `user:deload:{uid}` 1h |

---

### 7.7 Sessions

| Method | Endpoint | Description | Notes |
|---|---|---|---|
| `POST` | `/sessions` | Start a new workout session | Creates `workout_sessions` record; returns session with pre-filled suggestions |
| `GET` | `/sessions` | List past sessions | `?limit=20&before=cursor`; paginated |
| `GET` | `/sessions/:id` | Full session detail | `session:{id}` 2h; includes all exercises and sets |
| `PATCH` | `/sessions/:id` | Update session metadata (note, mood, bodyweight) | |
| `POST` | `/sessions/:id/complete` | Finalise session | Computes summary; enqueues `analyze-session`, `check-achievements` |
| `POST` | `/sessions/:id/abandon` | Abandon session | Marks incomplete |
| `POST` | `/sessions/:id/exercises` | Add exercise to active session | |
| `DELETE` | `/sessions/:id/exercises/:seId` | Remove exercise from session | |
| `POST` | `/sessions/:id/exercises/:seId/sets` | Log a set | Immediately checks PR; returns `{ is_pr, pr_type, delta_kg }` |
| `PATCH` | `/sessions/:id/exercises/:seId/sets/:setId` | Update a logged set | Re-runs PR check if weight/reps changed |
| `DELETE` | `/sessions/:id/exercises/:seId/sets/:setId` | Delete a set | |

---

### 7.8 Progress & Analytics

| Method | Endpoint | Description | Cache |
|---|---|---|---|
| `GET` | `/progress/prs` | All current personal records | `user:prs:{uid}` 10m |
| `GET` | `/progress/prs/:exerciseId` | PR history for one exercise | `user:pr:{uid}:{exId}` 10m |
| `GET` | `/progress/volume` | Weekly volume per muscle group (12 weeks) | `user:volume:{uid}:{weekISO}` 15m |
| `GET` | `/progress/lifts/:exerciseId` | Lift progression chart data | `user:progression:{uid}:{exId}` 30m |
| `GET` | `/progress/body` | Body weight + measurement history | `user:body:{uid}` 30m |
| `GET` | `/progress/adherence` | Adherence rate (4-week rolling) | `user:adherence:{uid}` 1h |
| `GET` | `/progress/mood` | Mood trend distribution (4-week) | `user:stats:{uid}` 5m |
| `GET` | `/progress/streak` | Current and longest workout streak | `user:stats:{uid}` 5m |
| `POST` | `/progress/body` | Log body weight or measurements | Invalidates `user:body:{uid}` |

---

### 7.9 Goals

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/goals` | All user goals with current progress |
| `POST` | `/goals` | Create a new goal |
| `PATCH` | `/goals/:id` | Update goal (target, date) |
| `DELETE` | `/goals/:id` | Delete a goal |
| `GET` | `/goals/:id/progress` | Goal progress history |

---

### 7.10 Notes

| Method | Endpoint | Description | Notes |
|---|---|---|---|
| `GET` | `/notes` | All notes with filters | `?level=session\|exercise\|set`, `?session_id=`, `?exercise_id=`, `?pinned=true` |
| `POST` | `/notes` | Create a note | Body: `{ note_level, session_id?, session_exercise_id?, session_set_id?, body, mood_tag?, is_pinned? }` |
| `PATCH` | `/notes/:id` | Update / pin / unpin note | Invalidates notes search cache |
| `DELETE` | `/notes/:id` | Delete a note | |
| `GET` | `/notes/search` | Full-text search across all notes | `?q=` required; cached with query hash |

---

### 7.11 Achievements

| Method | Endpoint | Description | Cache |
|---|---|---|---|
| `GET` | `/achievements` | All achievement definitions + user's earned ones | `achievements:definitions` 24h + `user:achievements:{uid}` 30m |
| `GET` | `/achievements/earned` | Only user's earned achievements | `user:achievements:{uid}` 30m |

---

### 7.12 Sync (Mobile Offline Support)

| Method | Endpoint | Description | Notes |
|---|---|---|---|
| `POST` | `/sync` | Bulk push local changes (batch upsert) | Enqueues `flush-sync-batch` job; returns `{ job_id, accepted: number }` |
| `GET` | `/sync/pull` | Pull server changes since a timestamp | `?since=ISO8601` required; returns delta of all changed records |
| `GET` | `/sync/status/:jobId` | Poll sync job status | Returns `{ status, applied, conflicts }` |

---

### 7.13 Admin (Internal — Requires `role: admin`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/admin/exercises` | Create system exercise |
| `PATCH` | `/admin/exercises/:id` | Update system exercise (triggers catalog cache bust) |
| `DELETE` | `/admin/exercises/:id` | Delete system exercise |
| `POST` | `/admin/programs` | Create system program |
| `PATCH` | `/admin/programs/:id` | Update system program |
| `POST` | `/admin/achievements` | Create achievement definition |
| `GET` | `/admin/cache/stats` | Redis cache hit rate and memory stats |
| `DELETE` | `/admin/cache/flush/:pattern` | Manual cache pattern flush |
| `GET` | `/admin/queues` | BullMQ dashboard data (queue depths, failed jobs) |
| `POST` | `/admin/queues/:name/retry-failed` | Retry all failed jobs in a queue |

---

## 8. Request / Response Contracts

### 8.1 `POST /sessions/:id/exercises/:seId/sets`

**Request:**
```json
{
  "set_number": 1,
  "weight_kg": 100,
  "reps_completed": 5,
  "rpe": 8.0,
  "set_type": "working",
  "rest_taken_sec": 180,
  "set_note": "Felt solid"
}
```

**Response `200`:**
```json
{
  "id": "uuid",
  "set_number": 1,
  "weight_kg": 100,
  "reps_completed": 5,
  "volume_kg": 500,
  "is_pr": true,
  "pr_type": "5rm",
  "pr_delta_kg": 2.5,
  "estimated_1rm": 116.67,
  "rest_timer_sec": 180
}
```

### 8.2 `POST /sessions/:id/complete`

**Request:** `{}` (no body required)

**Response `200`:**
```json
{
  "session_id": "uuid",
  "duration_sec": 3420,
  "total_volume_kg": 8750.5,
  "total_sets": 24,
  "pr_count": 2,
  "prs": [
    { "exercise": "Bench Press", "type": "5rm", "weight_kg": 100, "delta_kg": 2.5 }
  ],
  "sync_job_id": "bullmq-job-id",
  "next_week_generated": true
}
```

### 8.3 `POST /sync`

**Request:**
```json
{
  "records": [
    {
      "id": 1,
      "table_name": "workout_sessions",
      "record_id": "uuid",
      "operation": "INSERT",
      "payload": "{ ... }",
      "created_at": 1712850000
    }
  ]
}
```

**Response `202 Accepted`:**
```json
{
  "job_id": "bullmq-job-id",
  "accepted": 12,
  "poll_url": "/sync/status/bullmq-job-id"
}
```

### 8.4 Standard Error Response

```json
{
  "error": {
    "code": "EXERCISE_NOT_FOUND",
    "message": "Exercise with ID {id} does not exist or is not accessible.",
    "status": 404,
    "request_id": "req_01HXYZ..."
  }
}
```

---

## 9. Rate Limiting & Throttling

Rate limiting is enforced using Redis sliding window counters.

### 9.1 Rate Limit Tiers

| Tier | Applies To | Limit |
|---|---|---|
| Global per IP | Unauthenticated requests | 100 req/min |
| Auth endpoints | `/auth/register`, `/auth/forgot-password` | 5 req/min |
| Auth endpoints | `/auth/login` | 10 req/min |
| Standard user | All authenticated endpoints | 300 req/min |
| Analytics reads | `/progress/*` | 60 req/min |
| Sync endpoint | `/sync` | 10 req/min |
| Admin | `/admin/*` | 500 req/min |

### 9.2 Sliding Window Implementation

```typescript
// middleware/rate-limit.ts
export async function slidingWindowRateLimit(
  userId: string,
  endpoint: string,
  limit: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const key = CacheKeys.rateLimitSliding(userId, endpoint);
  const now = Date.now();
  const windowMs = windowSec * 1000;

  const pipeline = sessionRedis.pipeline();
  pipeline.zremrangebyscore(key, 0, now - windowMs); // remove expired timestamps
  pipeline.zadd(key, now, `${now}-${Math.random()}`); // add current request
  pipeline.zcard(key);                                // count requests in window
  pipeline.pexpire(key, windowMs);                    // set TTL
  const results = await pipeline.exec();

  const count = results?.[2]?.[1] as number ?? 0;
  const allowed = count <= limit;
  const remaining = Math.max(0, limit - count);
  const resetAt = Math.ceil((now + windowMs) / 1000);

  return { allowed, remaining, resetAt };
}
```

### 9.3 Rate Limit Response Headers

Every response includes:
```
X-RateLimit-Limit: 300
X-RateLimit-Remaining: 294
X-RateLimit-Reset: 1712850060
Retry-After: 60   (only when 429)
```

---

## 10. Error Codes Reference

| Code | HTTP Status | Description |
|---|---|---|
| `UNAUTHORIZED` | 401 | Missing or invalid JWT |
| `TOKEN_EXPIRED` | 401 | JWT access token has expired |
| `TOKEN_BLACKLISTED` | 401 | Token has been revoked (logout) |
| `FORBIDDEN` | 403 | Authenticated but insufficient permissions |
| `USER_NOT_FOUND` | 404 | User record does not exist |
| `EXERCISE_NOT_FOUND` | 404 | Exercise does not exist or inaccessible |
| `SESSION_NOT_FOUND` | 404 | Session does not exist |
| `ROUTINE_NOT_FOUND` | 404 | Routine does not exist |
| `PROGRAM_NOT_FOUND` | 404 | Program does not exist |
| `NOTE_NOT_FOUND` | 404 | Note does not exist |
| `SESSION_ALREADY_COMPLETED` | 409 | Attempting to modify a finished session |
| `SCHEDULE_CONFLICT` | 409 | Another workout is already scheduled on that date |
| `ENROLLMENT_CONFLICT` | 409 | User already enrolled in an active program |
| `EXERCISE_EQUIPMENT_MISMATCH` | 422 | Exercise requires equipment user doesn't have |
| `PLAN_CONSTRAINT_VIOLATION` | 422 | Proposed schedule violates fatigue/volume rules; returns `violations[]` |
| `SYNC_CONFLICT` | 409 | Sync record conflicts with server state; returns `conflicts[]` |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests; see `Retry-After` header |
| `VALIDATION_ERROR` | 400 | Request body fails schema validation; returns `fields[]` |
| `INTERNAL_ERROR` | 500 | Unexpected server error; includes `request_id` for tracing |
| `SERVICE_UNAVAILABLE` | 503 | Redis or DB temporarily unreachable |

---

*Last updated: April 2026 · Version 2.0 · Personal Gym App Infrastructure Docs*
