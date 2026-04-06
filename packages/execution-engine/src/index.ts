import { config } from 'dotenv';
import { resolve } from 'path';

// Load .env from root directory
config({ path: resolve(__dirname, '../../../.env') });

import { logger, NodeType } from '@workflow/shared';
import { ExecutionQueue } from './queue/execution-queue';
import { NodeRegistry } from './core/node-registry';
import { FileUploadNode } from './nodes/file-upload.node';
import { AIExtractionNode } from './nodes/ai-extraction.node';
import { DatabaseInsertNode } from './nodes/database-insert.node';
import { ExcelExportNode } from './nodes/excel-export.node';

// Log environment check
console.log('ANTHROPIC_API_KEY loaded:', !!process.env.ANTHROPIC_API_KEY);
console.log('DATABASE_URL loaded:', !!process.env.DATABASE_URL);

// Initialize node registry
const nodeRegistry = new NodeRegistry();

// Register nodes
nodeRegistry.register(NodeType.FILE_UPLOAD, new FileUploadNode());
nodeRegistry.register(NodeType.AI_EXTRACTION, new AIExtractionNode());
nodeRegistry.register(NodeType.DATABASE_INSERT, new DatabaseInsertNode());
nodeRegistry.register(NodeType.EXCEL_EXPORT, new ExcelExportNode());

logger.info('Registered nodes', {
  count: nodeRegistry.getAllNodes().length,
  types: nodeRegistry.getAllNodes().map((n) => n.type),
});

// Initialize execution queue with node registry
const executionQueue = new ExecutionQueue(nodeRegistry);

logger.info('Execution engine started');
logger.info('Waiting for workflow executions...');

// Graceful shutdown
const shutdown = async (signal: string) => {
  logger.info(`${signal} received, shutting down gracefully`);
  
  await executionQueue.close();
  
  logger.info('Execution engine stopped');
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Export for use in API
export { executionQueue, nodeRegistry };
