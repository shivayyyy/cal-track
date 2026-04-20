import Redis from 'ioredis';
import { env } from './env';

// ── Cache Redis (DB 0) ─────────────────────────────────────────────────────
// User-scoped data, computed aggregates, exercise library
export const cacheRedis = new Redis(env.REDIS_CACHE_URL, {
  maxRetriesPerRequest: 3,
  connectTimeout: 5000,
  commandTimeout: 2000,
  retryStrategy: (times: number) => Math.min(times * 100, 3000),
  enableReadyCheck: true,
  lazyConnect: true,
});

// ── Queue Redis (DB 1) ─────────────────────────────────────────────────────
// BullMQ job queues — requires specific config
export const queueRedis = new Redis(env.REDIS_QUEUE_URL, {
  maxRetriesPerRequest: null, // required by BullMQ
  enableReadyCheck: false,    // required by BullMQ
  lazyConnect: true,
});

// ── Session Redis (DB 2) ───────────────────────────────────────────────────
// JWT blacklist, rate limit counters, session tokens
export const sessionRedis = new Redis(env.REDIS_SESSION_URL, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

// ── Connection management ──────────────────────────────────────────────────
export async function connectRedis(): Promise<void> {
  const connectSafe = async (client: Redis) => {
    if (client.status === 'wait') {
      try {
        await client.connect();
      } catch (e: any) {
        if (!e.message?.includes('already connecting')) throw e;
      }
    }
  };

  try {
    await Promise.all([
      connectSafe(cacheRedis as any),
      connectSafe(queueRedis as any),
      connectSafe(sessionRedis as any),
    ]);
    console.log('✅ Redis connections established (cache, queue, session)');
  } catch (error) {
    console.error('❌ Redis connection failed:', error);
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  await Promise.all([
    cacheRedis.quit(),
    queueRedis.quit(),
    sessionRedis.quit(),
  ]);
  console.log('🔌 Redis connections closed');
}

// Error handlers
for (const [name, client] of Object.entries({ cache: cacheRedis, queue: queueRedis, session: sessionRedis })) {
  client.on('error', (err) => {
    console.error(`Redis ${name} error:`, err.message);
  });
  client.on('connect', () => {
    console.log(`Redis ${name} connected`);
  });
}
