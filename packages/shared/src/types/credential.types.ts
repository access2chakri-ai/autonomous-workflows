export enum CredentialType {
  DATABASE_POSTGRESQL = 'database-postgresql',
  DATABASE_MYSQL = 'database-mysql',
  DATABASE_MONGODB = 'database-mongodb',
  STORAGE_S3 = 'storage-s3',
  STORAGE_MINIO = 'storage-minio',
  API_KEY = 'api-key',
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  SMTP = 'smtp',
  OAUTH2 = 'oauth2',
}

export interface CredentialData {
  id: string;
  name: string;
  type: CredentialType;
  userId: string;
  workspaceId: string;
  encryptedData: string;
  iv: string;
  authTag: string;
  createdAt: Date;
  updatedAt: Date;
  lastUsed?: Date;
}

export interface CreateCredentialDto {
  name: string;
  type: CredentialType;
  data: Record<string, any>;
}

export interface UpdateCredentialDto {
  name?: string;
  data?: Record<string, any>;
}

export interface DecryptedCredential {
  id: string;
  name: string;
  type: CredentialType;
  data: Record<string, any>;
}

// Specific credential data types
export interface DatabaseCredential {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
}

export interface StorageCredential {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  region?: string;
  useSSL?: boolean;
}

export interface ApiKeyCredential {
  apiKey: string;
  baseUrl?: string;
}

export interface SmtpCredential {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  from: string;
}
