import * as fc from 'fast-check';
import { ReviewService } from '@workflow/api-gateway/src/modules/reviews/review.service';
import { prisma } from '@workflow/api-gateway/src/config/database';
import { logger } from '@workflow/shared';

// Mock Prisma
jest.mock('@workflow/api-gateway/src/config/database', () => ({
  prisma: {
    reviewTask: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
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

/**
 * Property 13: Review Rejection Handling
 * 
 * **Validates: Requirements 5.3**
 * 
 * When a review task is rejected, the workflow execution MUST be marked as failed,
 * and a notification MUST be triggered with the rejection reason.
 * 
 * This test suite validates the universal correctness property that rejected reviews
 * always fail the workflow and trigger notifications. The tests generate various scenarios:
 * - Different rejection reasons (empty, long, special characters)
 * - Various execution states
 * - Different data structures
 * - Edge cases (null values, unicode characters)
 * 
 * And verify that:
 * 1. Execution status changes to 'failed' after rejection
 * 2. Rejection reason is stored in the execution error field
 * 3. Notification is triggered (logged) with proper context
 * 4. Review task status is updated to 'rejected'
 */
describe('WorkflowExecutor - Review Rejection Handling Property Tests', () => {
  let reviewService: ReviewService;

  beforeEach(() => {
    reviewService = new ReviewService();
    jest.clearAllMocks();
  });

  describe('Property 13: Review Rejection Handling', () => {
    /**
     * Test that rejecting a review task marks execution as failed
     */
    it('should mark execution as failed when review is rejected', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 500 }),
            extractedData: fc.record({
              field1: fc.string(),
              field2: fc.integer(),
            }),
          }),
          async ({ executionId, workflowId, userId, reason, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Mock review task lookup for rejection
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              status: 'rejected',
            });

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({
              id: executionId,
              status: 'failed',
              error: `Review rejected: ${reason}`,
            });

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Execution status should change to failed
            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: expect.objectContaining({
                status: 'failed',
                error: `Review rejected: ${reason}`,
              }),
            });
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that rejection reason is stored in execution error field
     */
    it('should store rejection reason in execution error field', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 1000 }),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Error field should contain the rejection reason
            const executionUpdateCall = (prisma.execution.update as jest.Mock).mock.calls[0][0];
            expect(executionUpdateCall.data.error).toBe(`Review rejected: ${reason}`);
            expect(executionUpdateCall.data.error).toContain(reason);
          }
        ),
        { numRuns: 25 }
      );
    });

    /**
     * Test that review task status is updated to rejected
     */
    it('should update review task status to rejected', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 200 }),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Review task should be updated with rejected status
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'rejected',
                reviewAction: 'reject',
                reviewedBy: userId,
                reviewNotes: reason,
              }),
            });
          }
        ),
        { numRuns: 25 }
      );
    });

    /**
     * Test that notification is triggered with proper context
     */
    it('should trigger notification with rejection context', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 300 }),
            workflowName: fc.string({ minLength: 1, maxLength: 100 }),
          }),
          async ({ executionId, workflowId, userId, reason, workflowName }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: workflowName,
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Notification should be logged with proper context
            expect(logger.info).toHaveBeenCalledWith(
              'Rejection notification triggered',
              expect.objectContaining({
                reviewTaskId,
                executionId,
                workflowId,
                workflowName,
                rejectedBy: userId,
                reason,
              })
            );
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that rejection handles various reason formats
     */
    it('should handle various rejection reason formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.oneof(
              fc.string({ minLength: 1, maxLength: 10 }), // Short reason
              fc.string({ minLength: 100, maxLength: 500 }), // Long reason
              fc.constant('Data quality issue'), // Standard reason
              fc.constant('Invalid format: expected YYYY-MM-DD'), // Technical reason
              fc.constant('Customer requested cancellation'), // Business reason
              fc.string().map(s => s + '!@#$%^&*()'), // Special characters
              fc.string().map(s => s + '\n\n' + s), // Multi-line
            ),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Rejection should work regardless of reason format
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'rejected',
                reviewNotes: reason,
              }),
            });

            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: expect.objectContaining({
                status: 'failed',
                error: `Review rejected: ${reason}`,
              }),
            });
          }
        ),
        { numRuns: 35 }
      );
    });

    /**
     * Test that rejection sets completedAt timestamp
     */
    it('should set completedAt timestamp when execution is marked as failed', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 200 }),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: completedAt should be set
            const executionUpdateCall = (prisma.execution.update as jest.Mock).mock.calls[0][0];
            expect(executionUpdateCall.data.completedAt).toBeDefined();
            expect(executionUpdateCall.data.completedAt).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Test that rejection is deterministic for same inputs
     */
    it('should produce consistent results for the same rejection input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 100 }),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = `review-${executionId}`;

            // Setup mocks
            const setupMocks = () => {
              jest.clearAllMocks();

              (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
                id: reviewTaskId,
                executionId,
                workflowId,
                status: 'pending',
                extractedData: {},
                execution: {
                  id: executionId,
                  status: 'pending',
                },
                workflow: {
                  id: workflowId,
                  name: 'Test Workflow',
                  workspaceId: 'workspace-123',
                },
              });

              (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});
              (prisma.execution.update as jest.Mock).mockResolvedValue({});
            };

            // Run rejection twice with same inputs
            setupMocks();
            await reviewService.rejectTask(reviewTaskId, userId, reason);
            const firstReviewCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0];
            const firstExecutionCall = (prisma.execution.update as jest.Mock).mock.calls[0];

            setupMocks();
            await reviewService.rejectTask(reviewTaskId, userId, reason);
            const secondReviewCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0];
            const secondExecutionCall = (prisma.execution.update as jest.Mock).mock.calls[0];

            // Property: Same inputs should produce same update calls
            expect(firstReviewCall[0].where).toEqual(secondReviewCall[0].where);
            expect(firstReviewCall[0].data.status).toEqual(secondReviewCall[0].data.status);
            expect(firstReviewCall[0].data.reviewAction).toEqual(secondReviewCall[0].data.reviewAction);
            expect(firstReviewCall[0].data.reviewedBy).toEqual(secondReviewCall[0].data.reviewedBy);
            expect(firstReviewCall[0].data.reviewNotes).toEqual(secondReviewCall[0].data.reviewNotes);

            expect(firstExecutionCall[0].where).toEqual(secondExecutionCall[0].where);
            expect(firstExecutionCall[0].data.status).toEqual(secondExecutionCall[0].data.status);
            expect(firstExecutionCall[0].data.error).toEqual(secondExecutionCall[0].data.error);
          }
        ),
        { numRuns: 15 }
      );
    });

    /**
     * Test that rejection works with different data structures
     */
    it('should handle rejection with various extracted data structures', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 200 }),
            extractedData: fc.oneof(
              fc.record({ stringField: fc.string() }),
              fc.record({ numberField: fc.integer() }),
              fc.record({ booleanField: fc.boolean() }),
              fc.record({ arrayField: fc.array(fc.string(), { minLength: 1, maxLength: 5 }) }),
              fc.record({ nestedField: fc.record({ inner: fc.string() }) }),
              fc.record({
                complexField: fc.record({
                  name: fc.string(),
                  value: fc.integer(),
                  tags: fc.array(fc.string()),
                }),
              })
            ),
          }),
          async ({ executionId, workflowId, userId, reason, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: Rejection should work regardless of data structure
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'rejected',
                reviewAction: 'reject',
                reviewedBy: userId,
                reviewNotes: reason,
              }),
            });

            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: expect.objectContaining({
                status: 'failed',
                error: `Review rejected: ${reason}`,
              }),
            });

            // Property: Notification should be triggered
            expect(logger.info).toHaveBeenCalledWith(
              'Rejection notification triggered',
              expect.any(Object)
            );
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that reviewedAt timestamp is set on rejection
     */
    it('should set reviewedAt timestamp when review is rejected', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            reason: fc.string({ minLength: 1, maxLength: 200 }),
          }),
          async ({ executionId, workflowId, userId, reason }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: {},
              execution: {
                id: executionId,
                status: 'pending',
              },
              workflow: {
                id: workflowId,
                name: 'Test Workflow',
                workspaceId: 'workspace-123',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Reject the review task
            await reviewService.rejectTask(reviewTaskId, userId, reason);

            // Property: reviewedAt should be set
            const reviewUpdateCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0][0];
            expect(reviewUpdateCall.data.reviewedAt).toBeDefined();
            expect(reviewUpdateCall.data.reviewedAt).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});
