export enum NodeCategory {
  INPUT = 'input',
  PROCESSING = 'processing',
  OUTPUT = 'output',
}

export enum NodeType {
  // Input nodes
  FILE_UPLOAD = 'file-upload',
  FOLDER_WATCH = 'folder-watch',
  MANUAL_TRIGGER = 'manual-trigger',
  WEBHOOK = 'webhook',
  SCHEDULE = 'schedule',
  
  // Processing nodes
  AI_EXTRACTION = 'ai-extraction',
  DATA_MAPPING = 'data-mapping',
  VALIDATION = 'validation',
  CUSTOM_FUNCTION = 'custom-function',
  SQL_QUERY = 'sql-query',
  HTTP_REQUEST = 'http-request',
  
  // Output nodes
  DATABASE_INSERT = 'database-insert',
  EXCEL_EXPORT = 'excel-export',
  FILE_SAVE = 'file-save',
  EMAIL_SEND = 'email-send',
}

export interface NodeDefinition {
  type: NodeType;
  category: NodeCategory;
  name: string;
  description: string;
  icon?: string;
  configSchema: any; // JSON Schema
  inputSchema?: any;
  outputSchema?: any;
}

export interface NodeExecutionContext {
  nodeId: string;
  executionId: string;
  workflowId: string;
  input: any;
  config: Record<string, any>;
  credentials?: Record<string, any>;
  variables: Record<string, any>;
  logger: any;
}

export interface NodeExecutionOutput {
  success: boolean;
  output?: any;
  error?: string;
  logs?: string[];
  metadata?: Record<string, any>;
}

export interface INode {
  type: NodeType;
  category: NodeCategory;
  execute(context: NodeExecutionContext): Promise<NodeExecutionOutput>;
  validate(config: Record<string, any>): Promise<boolean>;
  getSchema(): any;
}
