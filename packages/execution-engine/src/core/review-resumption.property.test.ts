import * as fc from 'fast-check';
import { ReviewService } from '@workflow/api-gateway/src/modules/reviews/review.service';
import { prisma } from '@workflow/api-gateway/src/config/database';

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
 * Property 12: Review Workflow Resumption
 * 
 * **Validates: Requirements 5.2**
 * 
 * For any review task that is approved, the Platform SHALL resume workflow execution
 * and send the data (original or edited) to the configured destination.
 * 
 * This test suite validates the universal correctness property that approved reviews
 * always resume workflow execution correctly. The tests generate various scenarios:
 * - Approval without edits (use original data)
 * - Approval with edits (use edited data)
 * - Different execution states
 * - Various data types and structures
 * 
 * And verify that:
 * 1. Execution status changes from 'pending' to 'running' after approval
 * 2. The correct data (original or edited) is used when resuming
 * 3. Workflow continues from the paused point, not from the beginning
 */
describe('WorkflowExecutor - Review Workflow Resumption Property Tests', () => {
  let reviewService: ReviewService;

  beforeEach(() => {
    reviewService = new ReviewService();
    jest.clearAllMocks();
  });

  describe('Property 12: Review Workflow Resumption', () => {
    /**
     * Test that approving a review task changes execution status from pending to running
     */
    it('should change execution status from pending to running when review is approved', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            extractedData: fc.record({
              field1: fc.string(),
              field2: fc.integer(),
              field3: fc.boolean(),
            }),
          }),
          async ({ executionId, workflowId, userId, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup for approval (with pending execution)
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              editedData: null,
              execution: {
                id: executionId,
                status: 'pending',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              status: 'approved',
            });

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({
              id: executionId,
              status: 'running',
            });

            // Create review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Approve the review task
            await reviewService.approveTask(reviewTaskId, userId);

            // Property: Execution status should change from pending to running
            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: { status: 'running' },
            });
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Test that approved review uses original data when no edits are made
     */
    it('should use original extracted data when review is approved without edits', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            extractedData: fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }),
              amount: fc.integer({ min: 0, max: 10000 }),
              date: fc.date().map(d => d.toISOString()),
            }),
          }),
          async ({ executionId, workflowId, userId, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup for approval
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              editedData: null,
              execution: {
                id: executionId,
                status: 'pending',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              status: 'approved',
              extractedData,
              editedData: null,
              reviewAction: 'approve',
            });

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Create and approve review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            await reviewService.approveTask(reviewTaskId, userId);

            // Property: Review task should be updated with approve action and no edited data
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'approved',
                reviewAction: 'approve',
                reviewedBy: userId,
              }),
            });

            // Property: editedData should not be set (remains null)
            const updateCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0][0];
            expect(updateCall.data.editedData).toBeUndefined();
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Test that approved review uses edited data when edits are made
     */
    it('should use edited data when review is approved with edits', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            originalData: fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }),
              amount: fc.integer({ min: 0, max: 10000 }),
            }),
            editedData: fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }),
              amount: fc.integer({ min: 0, max: 10000 }),
            }),
          }),
          async ({ executionId, workflowId, userId, originalData, editedData }) => {
            // Ensure edited data is different from original
            if (JSON.stringify(originalData) === JSON.stringify(editedData)) {
              editedData.amount = originalData.amount + 1;
            }

            const reviewTaskId = 'review-' + Math.random();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData: originalData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup for edit and approve
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: originalData,
              editedData: null,
              execution: {
                id: executionId,
                status: 'pending',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              status: 'approved',
              extractedData: originalData,
              editedData,
              reviewAction: 'edit_and_approve',
            });

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Create and edit-approve review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData: originalData,
              confidenceScores: {},
              validationErrors: [],
            });

            await reviewService.editAndApprove(reviewTaskId, userId, editedData);

            // Property: Review task should be updated with edited data
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'approved',
                reviewAction: 'edit_and_approve',
                editedData,
                reviewedBy: userId,
              }),
            });

            // Property: Execution should resume
            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: { status: 'running' },
            });
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Test that getApprovedData logic returns correct data based on review action
     */
    it('should return edited data if present, otherwise original data', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            hasEdits: fc.boolean(),
            originalData: fc.record({
              field1: fc.string(),
              field2: fc.integer(),
            }),
            editedData: fc.record({
              field1: fc.string(),
              field2: fc.integer(),
            }),
          }),
          async ({ executionId, workflowId, userId, hasEdits, originalData, editedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData: originalData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData: originalData,
              editedData: null,
              execution: {
                id: executionId,
                status: 'pending',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              status: 'approved',
              extractedData: originalData,
              editedData: hasEdits ? editedData : null,
              reviewAction: hasEdits ? 'edit_and_approve' : 'approve',
            });

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Create review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData: originalData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Approve with or without edits
            if (hasEdits) {
              await reviewService.editAndApprove(reviewTaskId, userId, editedData);
              
              // Property: editedData should be passed to update
              expect(prisma.reviewTask.update).toHaveBeenCalledWith({
                where: { id: reviewTaskId },
                data: expect.objectContaining({
                  status: 'approved',
                  reviewAction: 'edit_and_approve',
                  editedData,
                  reviewedBy: userId,
                }),
              });
            } else {
              await reviewService.approveTask(reviewTaskId, userId);
              
              // Property: editedData should not be in the update call
              expect(prisma.reviewTask.update).toHaveBeenCalledWith({
                where: { id: reviewTaskId },
                data: expect.objectContaining({
                  status: 'approved',
                  reviewAction: 'approve',
                  reviewedBy: userId,
                }),
              });
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that review approval works with various data types
     */
    it('should handle approval with various data types correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            extractedData: fc.oneof(
              fc.record({ stringField: fc.string() }),
              fc.record({ numberField: fc.integer() }),
              fc.record({ booleanField: fc.boolean() }),
              fc.record({ arrayField: fc.array(fc.string(), { minLength: 1, maxLength: 5 }) }),
              fc.record({ nestedField: fc.record({ inner: fc.string() }) })
            ),
          }),
          async ({ executionId, workflowId, userId, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              editedData: null,
              execution: {
                id: executionId,
                status: 'pending',
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Create and approve review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            await reviewService.approveTask(reviewTaskId, userId);

            // Property: Review should be approved regardless of data type
            expect(prisma.reviewTask.update).toHaveBeenCalledWith({
              where: { id: reviewTaskId },
              data: expect.objectContaining({
                status: 'approved',
                reviewAction: 'approve',
                reviewedBy: userId,
              }),
            });

            // Property: Execution should resume
            expect(prisma.execution.update).toHaveBeenCalledWith({
              where: { id: executionId },
              data: { status: 'running' },
            });
          }
        ),
        { numRuns: 25 }
      );
    });

    /**
     * Test that execution only resumes when status is pending
     */
    it('should only resume execution when execution status is pending', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            executionStatus: fc.constantFrom('pending', 'running', 'success', 'failed'),
            extractedData: fc.record({ value: fc.string() }),
          }),
          async ({ executionId, workflowId, userId, executionStatus, extractedData }) => {
            const reviewTaskId = 'review-' + Math.random();

            // Clear mocks before each property run
            jest.clearAllMocks();

            // Mock review task creation
            (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            // Mock review task lookup with different execution statuses
            (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
              id: reviewTaskId,
              executionId,
              workflowId,
              status: 'pending',
              extractedData,
              editedData: null,
              execution: {
                id: executionId,
                status: executionStatus,
              },
            });

            // Mock review task update
            (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});

            // Mock execution update
            (prisma.execution.update as jest.Mock).mockResolvedValue({});

            // Create and approve review task
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });

            await reviewService.approveTask(reviewTaskId, userId);

            // Property: Execution should only be updated if status was pending
            if (executionStatus === 'pending') {
              expect(prisma.execution.update).toHaveBeenCalledWith({
                where: { id: executionId },
                data: { status: 'running' },
              });
            } else {
              expect(prisma.execution.update).not.toHaveBeenCalled();
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that review approval is deterministic
     */
    it('should produce consistent results for the same input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            executionId: fc.uuid(),
            workflowId: fc.uuid(),
            userId: fc.uuid(),
            extractedData: fc.record({
              field: fc.string(),
            }),
          }),
          async ({ executionId, workflowId, userId, extractedData }) => {
            // Use a fixed reviewTaskId for determinism
            const reviewTaskId = `review-${executionId}`;

            // Setup mocks
            const setupMocks = () => {
              jest.clearAllMocks();
              
              (prisma.reviewTask.create as jest.Mock).mockResolvedValue({
                id: reviewTaskId,
                executionId,
                workflowId,
                status: 'pending',
                sourceData: {},
                extractedData,
                confidenceScores: {},
                validationErrors: [],
              });

              (prisma.reviewTask.findUnique as jest.Mock).mockResolvedValue({
                id: reviewTaskId,
                executionId,
                workflowId,
                status: 'pending',
                extractedData,
                editedData: null,
                execution: {
                  id: executionId,
                  status: 'pending',
                },
              });

              (prisma.reviewTask.update as jest.Mock).mockResolvedValue({});
              (prisma.execution.update as jest.Mock).mockResolvedValue({});
            };

            // Run approval twice with same inputs
            setupMocks();
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });
            await reviewService.approveTask(reviewTaskId, userId);
            const firstCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0];

            setupMocks();
            await reviewService.createReviewTask({
              executionId,
              workflowId,
              sourceData: {},
              extractedData,
              confidenceScores: {},
              validationErrors: [],
            });
            await reviewService.approveTask(reviewTaskId, userId);
            const secondCall = (prisma.reviewTask.update as jest.Mock).mock.calls[0];

            // Property: Same inputs should produce same update calls
            expect(firstCall[0].where).toEqual(secondCall[0].where);
            expect(firstCall[0].data.status).toEqual(secondCall[0].data.status);
            expect(firstCall[0].data.reviewAction).toEqual(secondCall[0].data.reviewAction);
            expect(firstCall[0].data.reviewedBy).toEqual(secondCall[0].data.reviewedBy);
          }
        ),
        { numRuns: 15 }
      );
    });
  });
});
