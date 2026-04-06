import Redis from 'ioredis';
import { logger } from '@workflow/shared';

export const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on('connect', () => {
  logger.info('Redis connected successfully');
});

redis.on('error', (error) => {
  logger.error('Redis connection error', { error });
});

export async function connectRedis() {
  try {
    await redis.ping();
    logger.info('Redis connection verified');
  } catch (error) {
    logger.error('Redis connection failed', { error });
    throw error;
  }
}

export async function disconnectRedis() {
  await redis.quit();
  logger.info('Redis disconnected');
}
