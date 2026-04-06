export const ROLE_PERMISSIONS = {
  admin: [
    'workflow:create',
    'workflow:read',
    'workflow:update',
    'workflow:delete',
    'workflow:execute',
    'credential:create',
    'credential:read',
    'credential:update',
    'credential:delete',
    'execution:read',
    'execution:cancel',
    'system:admin',
    'user:manage',
  ],
  developer: [
    'workflow:create',
    'workflow:read',
    'workflow:update',
    'workflow:delete',
    'workflow:execute',
    'credential:create',
    'credential:read',
    'credential:update',
    'credential:delete',
    'execution:read',
    'execution:cancel',
  ],
  operator: [
    'workflow:read',
    'workflow:execute',
    'execution:read',
  ],
  viewer: [
    'workflow:read',
    'execution:read',
  ],
};

export const DEFAULT_WORKFLOW_SETTINGS = {
  timeout: 300000, // 5 minutes
  retryAttempts: 3,
  retryDelay: 5000, // 5 seconds
  concurrency: 1,
  errorHandling: 'stop' as const,
};

export const MAX_FILE_SIZE = 52428800; // 50MB
export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
  'application/json',
];

export const JWT_EXPIRY = {
  ACCESS_TOKEN: '15m',
  REFRESH_TOKEN: '7d',
};

export const RATE_LIMITS = {
  GLOBAL: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
  },
  AUTH: {
    windowMs: 15 * 60 * 1000,
    max: 5,
  },
  EXECUTION: {
    windowMs: 60 * 1000, // 1 minute
    max: 10,
  },
};
