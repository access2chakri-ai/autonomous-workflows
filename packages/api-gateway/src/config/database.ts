import { PrismaClient } from '@prisma/client';
import { logger } from '@workflow/shared';

export const prisma = new PrismaClient({
  log: [
    { level: 'query', emit: 'event' },
    { level: 'error', emit: 'stdout' },
    { level: 'warn', emit: 'stdout' },
  ],
});

// Log queries in development
if (process.env.NODE_ENV === 'development' && process.env.LOG_SQL_QUERIES === 'true') {
  prisma.$on('query' as never, (e: any) => {
    logger.debug('Query', { query: e.query, params: e.params, duration: e.duration });
  });
}

export async function connectDatabase() {
  try {
    console.log('DATABASE_URL:', process.env.DATABASE_URL);
    console.log('Attempting to connect to database...');
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error) {
    logger.error('Database connection failed', { error });
    console.error('Full error:', error);
    throw error;
  }
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
  logger.info('Database disconnected');
}
