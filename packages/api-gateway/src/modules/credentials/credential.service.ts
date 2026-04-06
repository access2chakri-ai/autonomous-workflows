import { prisma } from '../../config/database';
import {
  NotFoundError,
  CreateCredentialDto,
  UpdateCredentialDto,
  EncryptionService,
  logger,
} from '@workflow/shared';

export class CredentialService {
  private encryption: EncryptionService;

  constructor() {
    this.encryption = new EncryptionService();
  }

  async create(userId: string, workspaceId: string, dto: CreateCredentialDto) {
    // Encrypt credential data
    const encrypted = this.encryption.encryptObject(dto.data);

    const credential = await prisma.credential.create({
      data: {
        name: dto.name,
        type: dto.type,
        userId,
        workspaceId,
        encryptedData: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
    });

    logger.info('Credential created', {
      credentialId: credential.id,
      type: credential.type,
      userId,
    });

    return this.sanitize(credential);
  }

  async findAll(workspaceId: string) {
    const credentials = await prisma.credential.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });

    return credentials.map((c) => this.sanitize(c));
  }

  async findOne(id: string, workspaceId: string) {
    const credential = await prisma.credential.findFirst({
      where: { id, workspaceId },
    });

    if (!credential) {
      throw new NotFoundError('Credential', id);
    }

    return this.sanitize(credential);
  }

  async update(id: string, workspaceId: string, dto: UpdateCredentialDto) {
    await this.findOne(id, workspaceId);

    const updateData: any = {};

    if (dto.name) {
      updateData.name = dto.name;
    }

    if (dto.data) {
      const encrypted = this.encryption.encryptObject(dto.data);
      updateData.encryptedData = encrypted.ciphertext;
      updateData.iv = encrypted.iv;
      updateData.authTag = encrypted.authTag;
    }

    const credential = await prisma.credential.update({
      where: { id },
      data: updateData,
    });

    logger.info('Credential updated', { credentialId: id });

    return this.sanitize(credential);
  }

  async delete(id: string, workspaceId: string) {
    await this.findOne(id, workspaceId);

    await prisma.credential.delete({
      where: { id },
    });

    logger.info('Credential deleted', { credentialId: id });
  }

  async testConnection(id: string, workspaceId: string): Promise<boolean> {
    const credential = await prisma.credential.findFirst({
      where: { id, workspaceId },
    });

    if (!credential) {
      throw new NotFoundError('Credential', id);
    }

    // Decrypt credential
    const decrypted = this.encryption.decryptObject({
      ciphertext: credential.encryptedData,
      iv: credential.iv,
      authTag: credential.authTag,
    });

    // Test based on type
    try {
      if (credential.type === 'database-postgresql') {
        const { Client } = require('pg');
        const client = new Client({
          host: decrypted.host,
          port: decrypted.port,
          database: decrypted.database,
          user: decrypted.username,
          password: decrypted.password,
          ssl: decrypted.ssl ? { rejectUnauthorized: false } : false,
          connectionTimeoutMillis: 5000,
        });

        await client.connect();
        await client.query('SELECT 1');
        await client.end();

        return true;
      }

      // Add more credential type tests here

      return true;
    } catch (error: any) {
      logger.error('Credential test failed', {
        credentialId: id,
        type: credential.type,
        error: error.message,
      });
      throw new Error(`Connection test failed: ${error.message}`);
    }
  }

  private sanitize(credential: any) {
    // Remove sensitive fields
    const { encryptedData, iv, authTag, ...safe } = credential;
    return safe;
  }
}
