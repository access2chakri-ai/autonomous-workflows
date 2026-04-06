import {
  INode,
  NodeType,
  NodeCategory,
  NodeExecutionContext,
  NodeExecutionOutput,
  EncryptionService,
} from '@workflow/shared';
import { PrismaClient } from '@prisma/client';
import { Client as PgClient } from 'pg';

const prisma = new PrismaClient();

export class DatabaseInsertNode implements INode {
  type = NodeType.DATABASE_INSERT;
  category = NodeCategory.OUTPUT;

  async execute(context: NodeExecutionContext): Promise<NodeExecutionOutput> {
    try {
      const { config, input } = context;
      const credentialId = config.credentialId;
      const table = config.table;
      const mapping = config.mapping || {};

      if (!credentialId || !table) {
        return {
          success: false,
          error: 'Credential ID and table name are required',
        };
      }

      // Get credential
      const credential = await prisma.credential.findUnique({
        where: { id: credentialId },
      });

      if (!credential) {
        return {
          success: false,
          error: 'Credential not found',
        };
      }

      // Decrypt credential
      const encryption = new EncryptionService();
      const decryptedData = encryption.decryptObject({
        ciphertext: credential.encryptedData,
        iv: credential.iv,
        authTag: credential.authTag,
      });

      // Get data to insert
      const dataToInsert = this.mapData(input, mapping);

      context.logger.info('Inserting data into database', {
        table,
        recordCount: Array.isArray(dataToInsert) ? dataToInsert.length : 1,
      });

      // Insert data based on database type
      let result: any;
      if (credential.type === 'database-postgresql') {
        result = await this.insertPostgreSQL(decryptedData, table, dataToInsert);
      } else {
        return {
          success: false,
          error: `Database type ${credential.type} not supported yet`,
        };
      }

      // Update credential last used
      await prisma.credential.update({
        where: { id: credentialId },
        data: { lastUsed: new Date() },
      });

      return {
        success: true,
        output: {
          insertedCount: result.rowCount || 1,
          table,
        },
        logs: [
          `Connected to database: ${decryptedData.database}`,
          `Inserted ${result.rowCount || 1} record(s) into ${table}`,
        ],
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        logs: [`Error inserting data: ${error.message}`],
      };
    }
  }

  private async insertPostgreSQL(
    credentials: any,
    table: string,
    data: any
  ): Promise<any> {
    const client = new PgClient({
      host: credentials.host,
      port: credentials.port,
      database: credentials.database,
      user: credentials.username,
      password: credentials.password,
      ssl: credentials.ssl ? { rejectUnauthorized: false } : false,
    });

    try {
      await client.connect();

      // Handle single record or array
      const records = Array.isArray(data) ? data : [data];

      if (records.length === 0) {
        return { rowCount: 0 };
      }

      // Get columns from first record
      const columns = Object.keys(records[0]);
      const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

      let totalInserted = 0;

      for (const record of records) {
        const values = columns.map((col) => record[col]);
        const query = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;

        const result = await client.query(query, values);
        totalInserted += result.rowCount || 0;
      }

      return { rowCount: totalInserted };
    } finally {
      await client.end();
    }
  }

  private mapData(input: any, mapping: Record<string, string>): any {
    // If no mapping, return input as is
    if (Object.keys(mapping).length === 0) {
      return this.extractData(input);
    }

    // Apply mapping
    const mapped: any = {};
    for (const [targetField, sourcePath] of Object.entries(mapping)) {
      mapped[targetField] = this.getValueByPath(input, sourcePath);
    }

    return mapped;
  }

  private extractData(input: any): any {
    // Try to find extracted data in input
    if (input.extractedData) {
      return input.extractedData;
    }

    // Check previous node outputs
    for (const key in input) {
      const value = input[key];
      if (value && value.extractedData) {
        return value.extractedData;
      }
    }

    return input;
  }

  private getValueByPath(obj: any, path: string): any {
    const parts = path.split('.');
    let current = obj;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return undefined;
      }
    }

    return current;
  }

  async validate(config: Record<string, any>): Promise<boolean> {
    return !!config.credentialId && !!config.table;
  }

  getSchema(): any {
    return {
      type: 'object',
      properties: {
        credentialId: {
          type: 'string',
          description: 'Database credential ID',
        },
        table: {
          type: 'string',
          description: 'Table name to insert into',
        },
        mapping: {
          type: 'object',
          description: 'Field mapping (target: source path)',
        },
      },
      required: ['credentialId', 'table'],
    };
  }
}
