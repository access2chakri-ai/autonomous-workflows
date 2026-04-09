import { ReviewService } from './review.service';
import { prisma } from '../../config/database';
import { ReviewStatus, ReviewPriority, ReviewAction } from './review.types';

describe('ReviewService Integration Tests', () => {
  let reviewService: ReviewService;
  let testWorkflowId: string;
  let testExecutionId: string;
  let testUserId: string;

  beforeAll(async () => {
    reviewService = new ReviewService();
    
    // Create test data
    const workspace = await prisma.workspace.create({
      data: {
        name: 'Test Workspace',
        slug: 'test-workspace-' + Date.now(),
      },
    });

    const user = await prisma.user.create({
      data: {
        email: `test-${Date.now()}@example.com`,
        name: 'Test User',
        passwordHash: 'hash',
        workspaceId: workspace.id,
      },
    });

    testUserId = user.id;

    const workflow = await prisma.workflow.create({
      data: {
        name: 'Test Workflow',
        workspaceId: workspace.id,
        createdBy: user.id,
        nodes: [],
        edges: [],
      },
    });

    testWorkflowId = workflow.id;

    const execution = await prisma.execution.create({
      data: {
        workflowId: workflow.id,
        status: 'running',
        triggeredBy: user.id,
      },
    });

    testExecutionId = execution.id;
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.reviewTask.deleteMany({
      where: { executionId: testExecutionId },
    });
    await prisma.execution.deleteMany({
      where: { id: testExecutionId },
    });
    await prisma.workflow.deleteMany({
      where: { id: testWorkflowId },
    });
    await prisma.user.deleteMany({
      where: { id: testUserId },
    });
    await prisma.workspace.deleteMany({
      where: { users: { some: { id: testUserId } } },
    });
  });

  it('should create and manage a complete review workflow', async () => {
    // 1. Create a review task
    const task = await reviewService.createReviewTask({
      executionId: testExecutionId,
      workflowId: testWorkflowId,
      priority: ReviewPriority.HIGH,
      sourceData: { invoice: 'INV-001', amount: 1000 },
      extractedData: { invoice: 'INV-001', amount: 1000 },
      confidenceScores: { invoice: 0.95, amount: 0.65 },
      validationErrors: [],
    });

    expect(task.id).toBeDefined();
    expect(task.status).toBe(ReviewStatus.PENDING);
    expect(task.priority).toBe(ReviewPriority.HIGH);

    // 2. Get review queue
    const queue = await reviewService.getReviewQueue({
      workflowId: testWorkflowId,
      status: ReviewStatus.PENDING,
    });

    expect(queue.tasks.length).toBeGreaterThan(0);
    expect(queue.tasks[0].id).toBe(task.id);

    // 3. Assign the task
    const assignedTask = await reviewService.assignReviewTask(task.id, testUserId);
    expect(assignedTask.status).toBe(ReviewStatus.IN_PROGRESS);
    expect(assignedTask.assignedTo).toBe(testUserId);

    // 4. Edit and approve the task
    await reviewService.editAndApprove(
      task.id,
      testUserId,
      { invoice: 'INV-001', amount: 1100 },
      'Corrected amount'
    );

    // 5. Verify the task is approved
    const updatedTask = await prisma.reviewTask.findUnique({
      where: { id: task.id },
    });

    expect(updatedTask?.status).toBe(ReviewStatus.APPROVED);
    expect(updatedTask?.reviewAction).toBe(ReviewAction.EDIT_AND_APPROVE);
    expect(updatedTask?.reviewedBy).toBe(testUserId);
    expect(updatedTask?.editedData).toEqual({ invoice: 'INV-001', amount: 1100 });

    // 6. Get metrics
    const metrics = await reviewService.getReviewMetrics(testWorkflowId);
    expect(metrics.approvalRate).toBeGreaterThan(0);
  });

  it('should handle task rejection', async () => {
    // Create a task
    const task = await reviewService.createReviewTask({
      executionId: testExecutionId,
      workflowId: testWorkflowId,
      sourceData: { field: 'value' },
      extractedData: { field: 'invalid' },
      confidenceScores: { field: 0.3 },
    });

    // Assign and reject
    await reviewService.assignReviewTask(task.id, testUserId);
    await reviewService.rejectTask(task.id, testUserId, 'Data quality too low');

    const rejectedTask = await prisma.reviewTask.findUnique({
      where: { id: task.id },
    });

    expect(rejectedTask?.status).toBe(ReviewStatus.REJECTED);
    expect(rejectedTask?.reviewNotes).toBe('Data quality too low');
  });

  it('should handle task escalation', async () => {
    // Create a task
    const task = await reviewService.createReviewTask({
      executionId: testExecutionId,
      workflowId: testWorkflowId,
      sourceData: { field: 'value' },
      extractedData: { field: 'complex' },
      confidenceScores: { field: 0.5 },
    });

    // Escalate
    await reviewService.escalateTask(task.id, 'Requires manager approval');

    const escalatedTask = await prisma.reviewTask.findUnique({
      where: { id: task.id },
    });

    expect(escalatedTask?.status).toBe(ReviewStatus.ESCALATED);
    expect(escalatedTask?.escalationReason).toBe('Requires manager approval');
    expect(escalatedTask?.escalatedAt).toBeDefined();
  });
});
