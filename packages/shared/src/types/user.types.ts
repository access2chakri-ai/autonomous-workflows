export enum UserRole {
  ADMIN = 'admin',
  DEVELOPER = 'developer',
  OPERATOR = 'operator',
  VIEWER = 'viewer',
}

export enum Permission {
  // Workflows
  WORKFLOW_CREATE = 'workflow:create',
  WORKFLOW_READ = 'workflow:read',
  WORKFLOW_UPDATE = 'workflow:update',
  WORKFLOW_DELETE = 'workflow:delete',
  WORKFLOW_EXECUTE = 'workflow:execute',
  
  // Credentials
  CREDENTIAL_CREATE = 'credential:create',
  CREDENTIAL_READ = 'credential:read',
  CREDENTIAL_UPDATE = 'credential:update',
  CREDENTIAL_DELETE = 'credential:delete',
  
  // Executions
  EXECUTION_READ = 'execution:read',
  EXECUTION_CANCEL = 'execution:cancel',
  
  // System
  SYSTEM_ADMIN = 'system:admin',
  USER_MANAGE = 'user:manage',
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  permissions: Permission[];
  workspaceId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export interface CreateUserDto {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  workspaceId: string;
}
