
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { connectRedis, disconnectRedis } from './config/redis';
import { prisma } from './config/database';
import apiRouter from './routes';
import { errorHandler } from './middleware/error-handler.middleware';
import { rateLimit, RATE_LIMIT_TIERS } from './middleware/rate-limit.middleware';
import { registerCacheInvalidationHandlers } from './events/cache-invalidation.handler';
import { registerCronJobs } from './queues/cron';
import { startSessionWorker } from './workers/session.worker';
import { startAnalyticsWorker } from './workers/analytics.worker';
import { startPlanningWorker } from './workers/planning.worker';
import { startSyncWorker } from './workers/sync.worker';
import { startMaintenanceWorker } from './workers/maintenance.worker';
import { startNotificationWorker } from './workers/notification.worker';

const app = express();

// ── Core Middleware ─────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Global Rate Limit ───────────────────────────────────────────────────────
app.use(rateLimit(RATE_LIMIT_TIERS.globalIp));

// ── Health Check ────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    uptime: process.uptime(),
  });
});

// ── API Routes ──────────────────────────────────────────────────────────────
app.use('/v1', apiRouter);

// ── 404 Handler ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found', status: 404 },
  });
});

// ── Error Handler (must be last) ────────────────────────────────────────────
app.use(errorHandler);

// ── Bootstrap ───────────────────────────────────────────────────────────────
async function bootstrap(): Promise<void> {
  try {
    // Connect to databases
    await prisma.$connect();
    console.log('✅ PostgreSQL connected');

    await connectRedis();

    // Register event handlers
    registerCacheInvalidationHandlers();

    // Start BullMQ workers
    startSessionWorker();
    startAnalyticsWorker();
    startPlanningWorker();
    startSyncWorker();
    startMaintenanceWorker();
    startNotificationWorker();
    console.log('✅ BullMQ workers started');

    // Register cron jobs
    await registerCronJobs();

    // Start HTTP server
    const server = app.listen(parseInt(env.PORT), () => {
      console.log(`\n🏋️ CalTrack API running at http://localhost:${env.PORT}`);
      console.log(`   Environment: ${env.NODE_ENV}`);
      console.log(`   Health: http://localhost:${env.PORT}/health`);
      console.log(`   API Base: http://localhost:${env.PORT}/v1\n`);
    });

    // ── Graceful Shutdown ───────────────────────────────────────────────────
    const shutdown = async (signal: string) => {
      console.log(`\n🛑 ${signal} received — shutting down gracefully...`);

      server.close(async () => {
        await prisma.$disconnect();
        await disconnectRedis();
        console.log('👋 Goodbye!');
        process.exit(0);
      });

      // Force exit after 10s
      setTimeout(() => {
        console.error('⚠️ Forced shutdown after 10s timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Failed to start:', error);
    process.exit(1);
  }
}

bootstrap();
