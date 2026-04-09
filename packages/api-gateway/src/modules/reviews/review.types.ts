// Review Task Types and DTOs

export enum ReviewStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  ESCALATED = 'escalated',
}

export enum ReviewPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum ReviewAction {
  APPROVE = 'approve',
  REJECT = 'reject',
  EDIT_AND_APPROVE = 'edit_and_approve',
}

export interface CreateReviewTaskDto {
  executionId: string;
  workflowId: string;
  priority?: ReviewPriority;
  assignedTo?: string;
  sourceData: any;
  extractedData: any;
  confidenceScores: any;
  validationErrors?: any[];
}

export interface ReviewQueueFilters {
  status?: ReviewStatus;
  priority?: ReviewPriority;
  assignedTo?: string;
  workflowId?: string;
  page?: number;
  limit?: number;
}

export interface ReviewMetrics {
  pendingCount: number;
  averageReviewTime: number; // milliseconds
  approvalRate: number; // percentage
  rejectionRate: number; // percentage
  escalationRate: number; // percentage
}
