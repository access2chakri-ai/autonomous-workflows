import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { logger } from '@workflow/shared';
import { WorkflowExecutor } from '../core/workflow-executor';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export class ExecutionQueue {
  private queue: Queue;
  private worker: Worker;
  private executor: WorkflowExecutor;

  constructor(nodeRegistry?: any) {
    this.executor = new WorkflowExecutor(nodeRegistry);

    // Create queue
    this.queue = new Queue('workflow-executions', {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: {
          count: 100,
          age: 24 * 3600, // 24 hours
        },
        removeOnFail: {
          count: 1000,
        },
      },
    });

    // Create worker
    this.worker = new Worker(
      'workflow-executions',
      async (job: Job) => {
        return this.processJob(job);
      },
      {
        connection,
        concurrency: parseInt(process.env.MAX_CONCURRENT_EXECUTIONS || '5'),
      }
    );

    this.setupEventHandlers();
  }

  async addExecution(executionId: string, priority?: number): Promise<void> {
    await this.queue.add(
      'execute-workflow',
      { executionId },
      {
        priority: priority || 0,
        jobId: executionId,
      }
    );

    logger.info('Execution added to queue', { executionId });
  }

  private async processJob(job: Job): Promise<any> {
    const { executionId } = job.data;

    logger.info('Processing execution job', {
      jobId: job.id,
      executionId,
      attempt: job.attemptsMade + 1,
    });

    try {
      await this.executor.execute(executionId);
      return { success: true, executionId };
    } catch (error: any) {
      logger.error('Execution job failed', {
        jobId: job.id,
        executionId,
        error: error.message,
      });
      throw error;
    }
  }

  private setupEventHandlers(): void {
    this.worker.on('completed', (job) => {
      logger.info('Execution job completed', {
        jobId: job.id,
        executionId: job.data.executionId,
      });
    });

    this.worker.on('failed', (job, error) => {
      logger.error('Execution job failed', {
        jobId: job?.id,
        executionId: job?.data.executionId,
        error: error.message,
        attempts: job?.attemptsMade,
      });
    });

    this.worker.on('error', (error) => {
      logger.error('Worker error', { error: error.message });
    });
  }

  async getQueueStatus(): Promise<any> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      total: waiting + active + completed + failed,
    };
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
    await connection.quit();
    logger.info('Execution queue closed');
  }
}
