import { ReviewService } from './review.service';
import { prisma } from '../../config/database';
import { ReviewStatus, ReviewPriority, ReviewAction } from './review.types';

// Mock Prisma
jest.mock('../../config/database', () => ({
  prisma: {
    reviewTask: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    execution: {
      update: jest.fn(),
    },
  },
}));

// Mock logger
jest.mock('@workflow/shared', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
  NotFoundError: class NotFoundError extends Error {
    constructor(resource: string, id: string) {
      super(`${resource} with id ${id} not found`);
      this.name = 'NotFoundError';
    }
  },
}));

describe('ReviewService', () => {
  let reviewService: ReviewService;

  beforeEach(() => {
    reviewService = new ReviewService();
    jest.clearAllMocks();
  });

  describe('createReviewTask', () => {
    it('should create a review task with default values', async () => {
      const mockTask = {
        id: 'task-1',
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        status: ReviewStatus.PENDING,
        priority: ReviewPriority.MEDIUM,
        sourceData: { field: 'value' },
        extractedData: { field: 'extracted' },
        confidenceScores: { field: 0.85 },
        validationErrors: [],
        createdAt: new Date(),
      };

      (prisma.reviewTask.create as jest.Mock).mockResolvedValue(mockTask);

      const result = await reviewService.createReviewTask({
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        sourceData: { field: 'value' },
        extractedData: { field: 'extracted' },
        confidenceScores: { field: 0.85 },
      });

      expect(result).toEqual(mockTask);
      expect(prisma.reviewTask.create).toHaveBeenCalledWith({
        data: {
          executionId: 'exec-1',
          workflowId: 'workflow-1',
          status: ReviewStatus.PENDING,
          priority: ReviewPriority.MEDIUM,
          assignedTo: undefined,
          sourceData: { field: 'value' },
          extractedData: { field: 'extracted' },
          confidenceScores: { field: 0.85 },
          validationErrors: [],
        },
      });
    });

    it('should create a review task with custom priority and assignment', async () => {
      const mockTask = {
        id: 'task-1',
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        status: ReviewStatus.PENDING,
        priority: ReviewPriority.HIGH,
        assignedTo: 'user-1',
        sourceData: {},
        extractedData: {},
        confidenceScores: {},
        validationErrors: [],
        createdAt: new Date(),
      };

      (prisma.reviewTask.create as jest.Mock).mockResolvedValue(mockTask);

      await reviewService.createReviewTask({
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        priority: ReviewPriority.HIGH,
        assignedTo: 'user-1',
        sourceData: {},
        extractedData: {},
        confidenceScores: {},
      });

      expect(prisma.reviewTask.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          priority: ReviewPriority.HIGH,
          assignedTo: 'user-1',
        }),
      });
    });
  });

  describe('getReviewQueue', () => {
    it('should return paginated review tasks', async () => {
      const mockTasks = [
        { id: 'task-1', status: ReviewStatus.PENDING },
        { id: 'task-2', status: ReviewStatus.PENDING },
      ];

      (prisma.reviewTask.findMany as jest.Mock).mockResolvedValue(mockTasks);
      (prisma.reviewTask.count as jest.Mock).mockResolvedValue(10);

      const result = await reviewService.getReviewQueue({
        page: 1,
        limit: 20,
      });

      expect(result).toEqual({
        tasks: mockTasks,
        total: 10,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    });

    it('should filter by status', async () => {
      (prisma.reviewTask.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.reviewTask.count as jest.Mock).mockResolvedValue(0);

      await reviewService.getReviewQueue({
        status: ReviewStatus.PENDING,
      });

      expect(prisma.reviewTask.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: ReviewStatus.PENDING },
        })
      );
    });

    it('should filter by multiple criteria', async () => {
      (prisma.reviewTask.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.reviewTask.count as jest.Mock).mockResolvedValue(0);

      await reviewService.getReviewQueue({
        status: ReviewStatus.PENDING,
        priority: ReviewPriority.HIGH,
        assignedTo: 'user-1',
        workflowId: 'workflow-1',
      });

      expect(prisma.reviewTask.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: ReviewStatus.PENDING,
            priority: ReviewPriority.HIGH,
            assignedTo: 'user-1',
            workflowId: 'workflow-1',
          },
        })
      );
    });
  });

  describe('assignReviewTask', () => {
    it('should assign a pending task to a user', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.PENDING,
      };

      const updatedTask = {
        ...mockTask,
        status: ReviewStatus.IN_PROGRESS,
        assignedTo: 'user-1',
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue(updatedTask);

      const result = await reviewService.assignReviewTask('task-1', 'user-1');

      expect(result).toEqual(updatedTask);
      expect(prisma.reviewTask.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: {
          assignedTo: 'user-1',
          status: ReviewStatus.IN_PROGRESS,
        },
      });
    });

    it('should throw error if task not found', async () => {
      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        reviewService.assignReviewTask('task-1', 'user-1')
      ).rejects.toThrow('ReviewTask with id task-1 not found');
    });

    it('should throw error if task is not pending', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.APPROVED,
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);

      await expect(
        reviewService.assignReviewTask('task-1', 'user-1')
      ).rejects.toThrow('Can only assign pending review tasks');
    });
  });

  describe('approveTask', () => {
    it('should approve a review task and resume execution', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        execution: {
          id: 'exec-1',
          status: 'pending',
        },
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});
      (prisma.execution.update as jest.Mock).mockResolvedValue({});

      await reviewService.approveTask('task-1', 'user-1', 'Looks good');

      expect(prisma.reviewTask.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: {
          status: ReviewStatus.APPROVED,
          reviewAction: ReviewAction.APPROVE,
          reviewedBy: 'user-1',
          reviewedAt: expect.any(Date),
          reviewNotes: 'Looks good',
        },
      });

      expect(prisma.execution.update).toHaveBeenCalledWith({
        where: { id: 'exec-1' },
        data: {
          status: 'running',
        },
      });
    });

    it('should approve a review task without resuming if execution is not pending', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        execution: {
          id: 'exec-1',
          status: 'running',
        },
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

      await reviewService.approveTask('task-1', 'user-1', 'Looks good');

      expect(prisma.reviewTask.update).toHaveBeenCalled();
      expect(prisma.execution.update).not.toHaveBeenCalled();
    });

    it('should throw error if task not found', async () => {
      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        reviewService.approveTask('task-1', 'user-1')
      ).rejects.toThrow('ReviewTask with id task-1 not found');
    });
  });

  describe('rejectTask', () => {
    it('should reject a review task, mark execution as failed, and trigger notification', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        execution: {
          id: 'exec-1',
          status: 'pending',
        },
        workflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          workspaceId: 'workspace-1',
        },
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});
      (prisma.execution.update as jest.Mock).mockResolvedValue({});

      await reviewService.rejectTask('task-1', 'user-1', 'Invalid data');

      expect(prisma.reviewTask.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: {
          status: ReviewStatus.REJECTED,
          reviewAction: ReviewAction.REJECT,
          reviewedBy: 'user-1',
          reviewedAt: expect.any(Date),
          reviewNotes: 'Invalid data',
        },
      });

      expect(prisma.execution.update).toHaveBeenCalledWith({
        where: { id: 'exec-1' },
        data: {
          status: 'failed',
          completedAt: expect.any(Date),
          error: 'Review rejected: Invalid data',
        },
      });
    });

    it('should reject a review task without updating execution if execution is null', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        workflowId: 'workflow-1',
        execution: null,
        workflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          workspaceId: 'workspace-1',
        },
      };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

      await reviewService.rejectTask('task-1', 'user-1', 'Invalid data');

      expect(prisma.reviewTask.update).toHaveBeenCalled();
      expect(prisma.execution.update).not.toHaveBeenCalled();
    });
  });

  describe('editAndApprove', () => {
    it('should edit data, approve a review task, and resume execution', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        execution: {
          id: 'exec-1',
          status: 'pending',
        },
      };
      const editedData = { field: 'corrected value' };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});
      (prisma.execution.update as jest.Mock).mockResolvedValue({});

      await reviewService.editAndApprove('task-1', 'user-1', editedData, 'Fixed typo');

      expect(prisma.reviewTask.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: {
          status: ReviewStatus.APPROVED,
          reviewAction: ReviewAction.EDIT_AND_APPROVE,
          editedData,
          reviewedBy: 'user-1',
          reviewedAt: expect.any(Date),
          reviewNotes: 'Fixed typo',
        },
      });

      expect(prisma.execution.update).toHaveBeenCalledWith({
        where: { id: 'exec-1' },
        data: {
          status: 'running',
        },
      });
    });

    it('should edit and approve without resuming if execution is not pending', async () => {
      const mockTask = {
        id: 'task-1',
        status: ReviewStatus.IN_PROGRESS,
        executionId: 'exec-1',
        execution: {
          id: 'exec-1',
          status: 'running',
        },
      };
      const editedData = { field: 'corrected value' };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

      await reviewService.editAndApprove('task-1', 'user-1', editedData, 'Fixed typo');

      expect(prisma.reviewTask.update).toHaveBeenCalled();
      expect(prisma.execution.update).not.toHaveBeenCalled();
    });
  });

  describe('escalateTask', () => {
    it('should escalate a review task', async () => {
      const mockTask = { id: 'task-1', status: ReviewStatus.IN_PROGRESS };

      (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue(mockTask);
      (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

      await reviewService.escalateTask('task-1', 'Requires manager approval');

      expect(prisma.reviewTask.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: {
          status: ReviewStatus.ESCALATED,
          escalatedAt: expect.any(Date),
          escalationReason: 'Requires manager approval',
        },
      });
    });
  });

  describe('getReviewMetrics', () => {
    it('should calculate review metrics', async () => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 3600000);

      (prisma.reviewTask.count as jest.Mock)
        .mockResolvedValueOnce(5) // pending
        .mockResolvedValueOnce(20) // total
        .mockResolvedValueOnce(10) // approved
        .mockResolvedValueOnce(3) // rejected
        .mockResolvedValueOnce(2); // escalated

      (prisma.reviewTask.findMany as jest.Mock).mockResolvedValue([
        { createdAt: oneHourAgo, reviewedAt: now },
        { createdAt: oneHourAgo, reviewedAt: now },
      ]);

      const metrics = await reviewService.getReviewMetrics();

      expect(metrics).toEqual({
        pendingCount: 5,
        averageReviewTime: 3600000,
        approvalRate: 50,
        rejectionRate: 15,
        escalationRate: 10,
      });
    });

    it('should filter metrics by workflowId', async () => {
      (prisma.reviewTask.count as jest.Mock).mockResolvedValue(0);
      (prisma.reviewTask.findMany as jest.Mock).mockResolvedValue([]);

      await reviewService.getReviewMetrics('workflow-1');

      expect(prisma.reviewTask.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ workflowId: 'workflow-1' }),
        })
      );
    });
  });
});
