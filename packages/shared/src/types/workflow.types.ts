export enum WorkflowStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  ARCHIVED = 'archived',
}

export enum TriggerType {
  MANUAL = 'manual',
  FILE_UPLOAD = 'file_upload',
  FOLDER_WATCH = 'folder_watch',
  WEBHOOK = 'webhook',
  SCHEDULE = 'schedule',
}

export interface WorkflowNode {
  id: string;
  type: string;
  position: {
    x: number;
    y: number;
  };
  data: {
    label: string;
    config: Record<string, any>;
  };
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description?: string;
  version: string;
  status: WorkflowStatus;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  triggers: TriggerType[];
  settings: WorkflowSettings;
  createdBy: string;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowSettings {
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  concurrency?: number;
  errorHandling?: 'stop' | 'continue' | 'retry';
}

export interface CreateWorkflowDto {
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  triggers?: TriggerType[];
  settings?: WorkflowSettings;
}

export interface UpdateWorkflowDto {
  name?: string;
  description?: string;
  status?: WorkflowStatus;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
  triggers?: TriggerType[];
  settings?: WorkflowSettings;
}
