# Review Module

This module implements the human review workflow system for the platform evolution SMB focus feature. It provides queue management, task assignment, and review actions for outputs that require human validation.

## Overview

The Review module enables human-in-the-loop workflows by:
- Creating review tasks for flagged outputs (low confidence or validation failures)
- Managing a review queue with filtering and pagination
- Supporting task assignment to specific users
- Providing approve, reject, and edit-and-approve actions
- Tracking review metrics and performance

## Components

### Data Model

**ReviewTask** - Represents a single item in the review queue
- `id`: Unique identifier
- `executionId`: Reference to the workflow execution
- `workflowId`: Reference to the workflow
- `status`: Current status (pending, in_progress, approved, rejected, escalated)
- `priority`: Task priority (low, medium, high, urgent)
- `assignedTo`: User ID of assigned reviewer
- `sourceData`: Original input data
- `extractedData`: AI-extracted data
- `confidenceScores`: Confidence scores for each field
- `validationErrors`: List of validation errors
- `reviewAction`: Action taken (approve, reject, edit_and_approve)
- `editedData`: Corrected data (if edited)
- `reviewNotes`: Reviewer comments
- `escalatedAt`: Escalation timestamp
- `escalationReason`: Reason for escalation

### Service Methods

**ReviewService** provides the following methods:

#### Queue Management
- `createReviewTask(task: CreateReviewTaskDto): Promise<ReviewTask>`
  - Creates a new review task
  - Sets default status to PENDING and priority to MEDIUM

- `getReviewQueue(filters: ReviewQueueFilters): Promise<PaginatedResult>`
  - Retrieves review queue with filtering and pagination
  - Supports filtering by status, priority, assignedTo, workflowId
  - Orders by priority (desc) and createdAt (asc)

- `assignReviewTask(taskId: string, userId: string): Promise<ReviewTask>`
  - Assigns a pending task to a user
  - Changes status to IN_PROGRESS
  - Throws error if task is not pending

#### Review Actions
- `approveTask(taskId: string, userId: string, notes?: string): Promise<void>`
  - Approves a review task
  - Records reviewer, timestamp, and optional notes

- `rejectTask(taskId: string, userId: string, reason: string): Promise<void>`
  - Rejects a review task
  - Requires a rejection reason

- `editAndApprove(taskId: string, userId: string, editedData: any, notes?: string): Promise<void>`
  - Edits extracted data and approves
  - Stores both original and edited data

- `escalateTask(taskId: string, reason: string): Promise<void>`
  - Escalates a task for higher-level review
  - Records escalation timestamp and reason

#### Metrics
- `getReviewMetrics(workflowId?: string): Promise<ReviewMetrics>`
  - Calculates review performance metrics
  - Returns: pendingCount, averageReviewTime, approvalRate, rejectionRate, escalationRate
  - Can be filtered by workflowId

### API Endpoints

All endpoints require authentication via the `authGuard` middleware.

#### GET /api/reviews
Get review queue with optional filters
- Query params: status, priority, assignedTo, workflowId, page, limit
- Returns: { tasks, total, page, limit, totalPages }

#### POST /api/reviews/:id/assign
Assign a review task to a user
- Body: { userId: string }
- Returns: Updated ReviewTask

#### POST /api/reviews/:id/approve
Approve a review task
- Body: { notes?: string }
- Returns: { success: boolean }

#### POST /api/reviews/:id/reject
Reject a review task
- Body: { reason: string }
- Returns: { success: boolean }

#### POST /api/reviews/:id/edit-approve
Edit data and approve a review task
- Body: { editedData: any, notes?: string }
- Returns: { success: boolean }

#### POST /api/reviews/:id/escalate
Escalate a review task
- Body: { reason: string }
- Returns: { success: boolean }

#### GET /api/reviews/metrics
Get review metrics
- Query params: workflowId (optional)
- Returns: ReviewMetrics

## Usage Example

```typescript
import { ReviewService } from './modules/reviews';

const reviewService = new ReviewService();

// Create a review task
const task = await reviewService.createReviewTask({
  executionId: 'exec-123',
  workflowId: 'workflow-456',
  priority: ReviewPriority.HIGH,
  sourceData: { invoice: 'INV-001', amount: 1000 },
  extractedData: { invoice: 'INV-001', amount: 1000 },
  confidenceScores: { invoice: 0.95, amount: 0.65 },
  validationErrors: [],
});

// Get review queue
const queue = await reviewService.getReviewQueue({
  status: ReviewStatus.PENDING,
  priority: ReviewPriority.HIGH,
  page: 1,
  limit: 20,
});

// Assign task
await reviewService.assignReviewTask(task.id, 'user-123');

// Edit and approve
await reviewService.editAndApprove(
  task.id,
  'user-123',
  { invoice: 'INV-001', amount: 1100 },
  'Corrected amount based on updated invoice'
);

// Get metrics
const metrics = await reviewService.getReviewMetrics('workflow-456');
console.log(`Approval rate: ${metrics.approvalRate}%`);
```

## Testing

The module includes comprehensive unit tests and integration tests:

- **Unit Tests** (`review.service.test.ts`): Test individual service methods with mocked dependencies
- **Integration Tests** (`review.integration.test.ts`): Test complete workflows with real database

Run tests:
```bash
npm test -- review.service.test.ts
npm test -- review.integration.test.ts
```

## Database Schema

The ReviewTask table is defined in `prisma/schema.prisma`:

```prisma
model ReviewTask {
  id               String    @id @default(uuid())
  executionId      String
  workflowId       String
  status           String    @default("pending")
  priority         String    @default("medium")
  assignedTo       String?
  createdAt        DateTime  @default(now())
  reviewedAt       DateTime?
  reviewedBy       String?
  sourceData       Json
  extractedData    Json
  confidenceScores Json
  validationErrors Json      @default("[]")
  reviewAction     String?
  editedData       Json?
  reviewNotes      String?
  escalatedAt      DateTime?
  escalationReason String?

  execution Execution @relation(fields: [executionId], references: [id], onDelete: Cascade)
  workflow  Workflow  @relation(fields: [workflowId], references: [id], onDelete: Cascade)

  @@index([executionId])
  @@index([workflowId])
  @@index([status])
  @@index([assignedTo])
  @@index([createdAt])
}
```

## Requirements Validation

This implementation satisfies the following requirements from the platform evolution spec:

- **Requirement 5.1**: Review queue interface listing all outputs pending human review
- **Requirement 5.7**: Support review assignment to specific users
- **Requirement 5.8**: Track review metrics (pending count, average review time, approval rate)

## Future Enhancements

Potential improvements for future iterations:
- Real-time notifications when tasks are added to queue
- Bulk review actions for similar tasks
- Review task templates for common scenarios
- Advanced filtering and search capabilities
- Review performance dashboards
- Automated escalation based on time thresholds
