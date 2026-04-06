export enum ExecutionStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  TIMEOUT = 'timeout',
}

export enum NodeExecutionStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

export interface ExecutionContext {
  executionId: string;
  workflowId: string;
  userId: string;
  workspaceId: string;
  input: any;
  variables: Record<string, any>;
  metadata: Record<string, any>;
}

export interface NodeExecutionResult {
  nodeId: string;
  status: NodeExecutionStatus;
  startedAt: Date;
  completedAt?: Date;
  input: any;
  output?: any;
  error?: string;
  retryCount: number;
  duration: number;
  logs: string[];
}

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  startedAt: Date;
  completedAt?: Date;
  triggeredBy: string;
  triggerType: string;
  input: any;
  output?: any;
  error?: string;
  nodeExecutions: NodeExecutionResult[];
  metadata: Record<string, any>;
  duration?: number;
}

export interface StartExecutionDto {
  workflowId: string;
  input?: any;
  triggerType?: string;
  metadata?: Record<string, any>;
}

export interface ExecutionFilter {
  workflowId?: string;
  status?: ExecutionStatus;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}
