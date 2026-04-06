import { prisma } from '../../config/database';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import {
  NotFoundError,
  StartExecutionDto,
  ExecutionStatus,
  logger,
} from '@workflow/shared';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const executionQueue = new Queue('workflow-executions', { connection });

export class ExecutionService {
  async startExecution(userId: string, workspaceId: string, dto: StartExecutionDto) {
    // Get workflow
    const workflow = await prisma.workflow.findFirst({
      where: {
        id: dto.workflowId,
        workspaceId,
      },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow', dto.workflowId);
    }

    // Create execution record
    const execution = await prisma.execution.create({
      data: {
        workflowId: dto.workflowId,
        status: ExecutionStatus.PENDING,
        triggeredBy: userId,
        triggerType: dto.triggerType || 'manual',
        input: dto.input || {},
        metadata: dto.metadata || {},
      },
    });

    logger.info('Execution created', {
      executionId: execution.id,
      workflowId: dto.workflowId,
      userId,
    });

    // Add to BullMQ queue
    await executionQueue.add(
      'execute-workflow',
      { executionId: execution.id },
      { jobId: execution.id }
    );

    logger.info('Execution added to queue', {
      executionId: execution.id,
    });

    return execution;
  }

  async findAll(workspaceId: string, filters?: any) {
    const limit = filters?.limit ? parseInt(filters.limit, 10) : 50;
    const offset = filters?.offset ? parseInt(filters.offset, 10) : 0;
    
    const executions = await prisma.execution.findMany({
      where: {
        workflow: {
          workspaceId,
        },
        ...(filters?.workflowId && { workflowId: filters.workflowId }),
        ...(filters?.status && { status: filters.status }),
      },
      orderBy: { startedAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return executions;
  }

  async findOne(id: string, workspaceId: string) {
    const execution = await prisma.execution.findFirst({
      where: {
        id,
        workflow: {
          workspaceId,
        },
      },
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
            nodes: true,
            edges: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!execution) {
      throw new NotFoundError('Execution', id);
    }

    return execution;
  }

  async cancelExecution(id: string, workspaceId: string) {
    const execution = await this.findOne(id, workspaceId);

    if (execution.status !== ExecutionStatus.PENDING && execution.status !== ExecutionStatus.RUNNING) {
      throw new Error('Can only cancel pending or running executions');
    }

    await prisma.execution.update({
      where: { id },
      data: {
        status: ExecutionStatus.CANCELLED,
        completedAt: new Date(),
      },
    });

    logger.info('Execution cancelled', { executionId: id });
  }

  async getStats(workspaceId: string) {
    const [total, pending, running, success, failed] = await Promise.all([
      prisma.execution.count({
        where: { workflow: { workspaceId } },
      }),
      prisma.execution.count({
        where: {
          workflow: { workspaceId },
          status: ExecutionStatus.PENDING,
        },
      }),
      prisma.execution.count({
        where: {
          workflow: { workspaceId },
          status: ExecutionStatus.RUNNING,
        },
      }),
      prisma.execution.count({
        where: {
          workflow: { workspaceId },
          status: ExecutionStatus.SUCCESS,
        },
      }),
      prisma.execution.count({
        where: {
          workflow: { workspaceId },
          status: ExecutionStatus.FAILED,
        },
      }),
    ]);

    return {
      total,
      pending,
      running,
      success,
      failed,
      successRate: total > 0 ? ((success / total) * 100).toFixed(2) : 0,
    };
  }
}
