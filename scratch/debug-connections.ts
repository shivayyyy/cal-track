
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../apps/api/.env') });

async function testConnections() {
  console.log('Testing connections...');
  console.log('DATABASE_URL:', process.env.DATABASE_URL?.split('@')[1]);
  console.log('REDIS_CACHE_URL:', process.env.REDIS_CACHE_URL?.split('@')[1]);

  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
    log: ['query', 'info', 'warn', 'error'],
  });

  try {
    console.log('--- Testing Prisma ---');
    await prisma.$connect();
    console.log('✅ Prisma connected');
    const userCount = await prisma.user.count();
    console.log('✅ Prisma query successful, user count:', userCount);
  } catch (err) {
    console.error('❌ Prisma failed:', err);
  } finally {
    await prisma.$disconnect();
  }

  console.log('\n--- Testing Redis (ioredis) ---');
  const redis = new Redis(process.env.REDIS_CACHE_URL as string, {
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
  });

  redis.on('error', (err) => console.error('Redis Event Error:', err.message));

  try {
    await redis.connect();
    console.log('✅ Redis connected');
    await redis.set('test-key', 'ok');
    const val = await redis.get('test-key');
    console.log('✅ Redis query successful, test-key:', val);
  } catch (err) {
    console.error('❌ Redis failed:', err);
  } finally {
    await redis.quit();
  }
}

testConnections();
