import { prisma } from '../../config/database';
import { NotFoundError, logger } from '@workflow/shared';
import {
  CreateReviewTaskDto,
  ReviewQueueFilters,
  ReviewMetrics,
  ReviewStatus,
  ReviewPriority,
  ReviewAction,
} from './review.types';

export class ReviewService {
  /**
   * Create a new review task
   */
  async createReviewTask(task: CreateReviewTaskDto) {
    const reviewTask = await prisma.reviewTask.create({
      data: {
        executionId: task.executionId,
        workflowId: task.workflowId,
        status: ReviewStatus.PENDING,
        priority: task.priority || ReviewPriority.MEDIUM,
        assignedTo: task.assignedTo,
        sourceData: task.sourceData,
        extractedData: task.extractedData,
        confidenceScores: task.confidenceScores,
        validationErrors: task.validationErrors || [],
      },
    });

    logger.info('Review task created', {
      reviewTaskId: reviewTask.id,
      executionId: task.executionId,
      workflowId: task.workflowId,
    });

    return reviewTask;
  }

  /**
   * Get review queue with filters
   */
  async getReviewQueue(filters: ReviewQueueFilters) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.priority) {
      where.priority = filters.priority;
    }

    if (filters.assignedTo) {
      where.assignedTo = filters.assignedTo;
    }

    if (filters.workflowId) {
      where.workflowId = filters.workflowId;
    }

    const [tasks, total] = await Promise.all([
      prisma.reviewTask.findMany({
        where,
        orderBy: [
          { priority: 'desc' },
          { createdAt: 'asc' },
        ],
        take: limit,
        skip,
        include: {
          workflow: {
            select: {
              id: true,
              name: true,
            },
          },
          execution: {
            select: {
              id: true,
              status: true,
              startedAt: true,
            },
          },
        },
      }),
      prisma.reviewTask.count({ where }),
    ]);

    return {
      tasks,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get a single review task by ID
   */
  async getTask(taskId: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
        execution: {
          select: {
            id: true,
            status: true,
            startedAt: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    return task;
  }

  /**
   * Assign a review task to a user
   */
  async assignReviewTask(taskId: string, userId: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    if (task.status !== ReviewStatus.PENDING) {
      throw new Error('Can only assign pending review tasks');
    }

    const updatedTask = await prisma.reviewTask.update({
      where: { id: taskId },
      data: {
        assignedTo: userId,
        status: ReviewStatus.IN_PROGRESS,
      },
    });

    logger.info('Review task assigned', {
      reviewTaskId: taskId,
      userId,
    });

    return updatedTask;
  }

  /**
   * Approve a review task
   * This will resume workflow execution by updating the execution status
   */
  async approveTask(taskId: string, userId: string, notes?: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
      include: {
        execution: true,
      },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    // Update review task status
    await prisma.reviewTask.update({
      where: { id: taskId },
      data: {
        status: ReviewStatus.APPROVED,
        reviewAction: ReviewAction.APPROVE,
        reviewedBy: userId,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });

    // Resume workflow execution by updating execution status back to RUNNING
    // The workflow executor is polling for this status change
    if (task.execution && task.execution.status === 'pending') {
      await prisma.execution.update({
        where: { id: task.executionId },
        data: {
          status: 'running',
        },
      });

      logger.info('Workflow execution resumed after approval', {
        executionId: task.executionId,
        reviewTaskId: taskId,
      });
    }

    logger.info('Review task approved', {
      reviewTaskId: taskId,
      userId,
    });
  }

  /**
   * Reject a review task
   * This will mark the execution as failed and trigger notifications
   */
  async rejectTask(taskId: string, userId: string, reason: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
      include: {
        execution: true,
        workflow: {
          select: {
            id: true,
            name: true,
            workspaceId: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    // Update review task status
    await prisma.reviewTask.update({
      where: { id: taskId },
      data: {
        status: ReviewStatus.REJECTED,
        reviewAction: ReviewAction.REJECT,
        reviewedBy: userId,
        reviewedAt: new Date(),
        reviewNotes: reason,
      },
    });

    // Update execution status to failed since review was rejected
    if (task.execution) {
      await prisma.execution.update({
        where: { id: task.executionId },
        data: {
          status: 'failed',
          completedAt: new Date(),
          error: `Review rejected: ${reason}`,
        },
      });

      logger.info('Workflow execution marked as failed after rejection', {
        executionId: task.executionId,
        reviewTaskId: taskId,
      });
    }

    // Trigger notification for rejection
    await this.sendRejectionNotification(task, userId, reason);

    logger.info('Review task rejected', {
      reviewTaskId: taskId,
      userId,
      reason,
    });
  }

  /**
   * Send notification when a review task is rejected
   * This is a placeholder for the notification system
   */
  private async sendRejectionNotification(
    task: any,
    userId: string,
    reason: string
  ): Promise<void> {
    try {
      // TODO: Integrate with notification service when available
      // For now, just log the notification
      logger.info('Rejection notification triggered', {
        reviewTaskId: task.id,
        executionId: task.executionId,
        workflowId: task.workflowId,
        workflowName: task.workflow?.name,
        rejectedBy: userId,
        reason,
        // In a real implementation, this would:
        // 1. Look up notification preferences for the workflow owner
        // 2. Send email/SMS/webhook based on preferences
        // 3. Create in-app notification
      });
    } catch (error: any) {
      logger.error('Failed to send rejection notification', {
        reviewTaskId: task.id,
        error: error.message,
      });
      // Don't throw - notification failure shouldn't block the rejection
    }
  }

  /**
   * Edit data and approve a review task
   * This will update the extracted data and resume workflow execution
   */
  async editAndApprove(taskId: string, userId: string, editedData: any, notes?: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
      include: {
        execution: true,
      },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    // Update review task with edited data
    await prisma.reviewTask.update({
      where: { id: taskId },
      data: {
        status: ReviewStatus.APPROVED,
        reviewAction: ReviewAction.EDIT_AND_APPROVE,
        editedData,
        reviewedBy: userId,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });

    // Resume workflow execution by updating execution status back to RUNNING
    // The workflow executor will use the edited data from the review task
    if (task.execution && task.execution.status === 'pending') {
      await prisma.execution.update({
        where: { id: task.executionId },
        data: {
          status: 'running',
        },
      });

      logger.info('Workflow execution resumed after edit and approval', {
        executionId: task.executionId,
        reviewTaskId: taskId,
        dataEdited: true,
      });
    }

    logger.info('Review task edited and approved', {
      reviewTaskId: taskId,
      userId,
    });
  }

  /**
   * Escalate a review task
   */
  async escalateTask(taskId: string, reason: string) {
    const task = await prisma.reviewTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new NotFoundError('ReviewTask', taskId);
    }

    await prisma.reviewTask.update({
      where: { id: taskId },
      data: {
        status: ReviewStatus.ESCALATED,
        escalatedAt: new Date(),
        escalationReason: reason,
      },
    });

    logger.info('Review task escalated', {
      reviewTaskId: taskId,
      reason,
    });
  }

  /**
   * Get review metrics for a workspace or specific workflow
   */
  async getReviewMetrics(workflowId?: string): Promise<ReviewMetrics> {
    const where: any = {};

    if (workflowId) {
      where.workflowId = workflowId;
    }

    const [
      pendingCount,
      totalCount,
      approvedCount,
      rejectedCount,
      escalatedCount,
      reviewedTasks,
    ] = await Promise.all([
      prisma.reviewTask.count({
        where: { ...where, status: ReviewStatus.PENDING },
      }),
      prisma.reviewTask.count({ where }),
      prisma.reviewTask.count({
        where: { ...where, status: ReviewStatus.APPROVED },
      }),
      prisma.reviewTask.count({
        where: { ...where, status: ReviewStatus.REJECTED },
      }),
      prisma.reviewTask.count({
        where: { ...where, status: ReviewStatus.ESCALATED },
      }),
      prisma.reviewTask.findMany({
        where: {
          ...where,
          reviewedAt: { not: null },
        },
        select: {
          createdAt: true,
          reviewedAt: true,
        },
      }),
    ]);

    // Calculate average review time
    let averageReviewTime = 0;
    if (reviewedTasks.length > 0) {
      const totalReviewTime = reviewedTasks.reduce((sum, task) => {
        if (task.reviewedAt) {
          return sum + (task.reviewedAt.getTime() - task.createdAt.getTime());
        }
        return sum;
      }, 0);
      averageReviewTime = totalReviewTime / reviewedTasks.length;
    }

    // Calculate rates
    const approvalRate = totalCount > 0 ? (approvedCount / totalCount) * 100 : 0;
    const rejectionRate = totalCount > 0 ? (rejectedCount / totalCount) * 100 : 0;
    const escalationRate = totalCount > 0 ? (escalatedCount / totalCount) * 100 : 0;

    return {
      pendingCount,
      averageReviewTime,
      approvalRate,
      rejectionRate,
      escalationRate,
    };
  }
}
