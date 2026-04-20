// ============================================================================
// Cache Service — L2 Redis caching with compression, read-through,
// stampede prevention, and tag-based invalidation
// ============================================================================

import { cacheRedis } from '../config/redis';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const COMPRESSION_THRESHOLD_BYTES = 1024;

export class CacheService {
  // ── Core get/set with optional compression ──────────────────────────────

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await cacheRedis.getBuffer(key);
      if (!raw) return null;

      // Check for gzip magic bytes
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

  // ── Read-through helper ─────────────────────────────────────────────────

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

  // ── Probabilistic Early Recomputation (XFetch) ──────────────────────────

  async getOrSetXFetch<T>(
    key: string,
    ttlSeconds: number,
    fetchFn: () => Promise<T>,
    beta: number = 1.0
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
    const delta = (Date.now() - start) / 1000;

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

  // ── Atomic increment (rate limiting, counters) ──────────────────────────

  async increment(key: string, ttlSeconds: number): Promise<number> {
    const pipeline = cacheRedis.pipeline();
    pipeline.incr(key);
    pipeline.expire(key, ttlSeconds, 'NX');
    const results = await pipeline.exec();
    return (results?.[0]?.[1] as number) ?? 0;
  }

  // ── Hash operations ─────────────────────────────────────────────────────

  async hset(key: string, field: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await cacheRedis.hset(key, field, JSON.stringify(value));
    if (ttlSeconds) await cacheRedis.expire(key, ttlSeconds);
  }

  async hget<T>(key: string, field: string): Promise<T | null> {
    const raw = await cacheRedis.hget(key, field);
    return raw ? JSON.parse(raw) : null;
  }

  // ── List operations (activity feed) ─────────────────────────────────────

  async lpush(key: string, value: unknown, maxLength: number, ttlSeconds: number): Promise<void> {
    const pipeline = cacheRedis.pipeline();
    pipeline.lpush(key, JSON.stringify(value));
    pipeline.ltrim(key, 0, maxLength - 1);
    pipeline.expire(key, ttlSeconds);
    await pipeline.exec();
  }

  // ── Tag-based invalidation ──────────────────────────────────────────────

  async tagKeys(tag: string, ...keys: string[]): Promise<void> {
    await cacheRedis.sadd(`tag:${tag}`, ...keys);
    await cacheRedis.expire(`tag:${tag}`, 86400);
  }

  async invalidateTag(tag: string): Promise<void> {
    const keys = await cacheRedis.smembers(`tag:${tag}`);
    if (keys.length) await this.del(...keys, `tag:${tag}`);
  }
}

export const cache = new CacheService();
