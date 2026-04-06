import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { errorFilter } from './common/filters/error.filter';
import { logger } from '@workflow/shared';

// Import routers
import authRouter from './modules/auth/auth.controller';
import workflowRouter from './modules/workflows/workflow.controller';
import executionRouter from './modules/executions/execution.controller';
import credentialRouter from './modules/credentials/credential.controller';
import agentRouter from './modules/agents/agent.controller';
import fileRouter from './modules/files/file.controller';

export function createApp(): Application {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
    credentials: true,
  }));

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Compression
  app.use(compression());

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP',
  });
  app.use('/api', limiter);

  // Health check
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // API routes
  app.use('/api/auth', authRouter);
  app.use('/api/workflows', workflowRouter);
  app.use('/api/executions', executionRouter);
  app.use('/api/credentials', credentialRouter);
  app.use('/api/agents', agentRouter);
  app.use('/api/files', fileRouter);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Error handler (must be last)
  app.use(errorFilter);

  return app;
}
