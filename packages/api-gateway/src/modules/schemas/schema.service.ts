import { prisma } from '../../config/database';
import { NotFoundError, logger } from '@workflow/shared';
import { SchemaValidator, ValidationResult } from './schema-validator';

export interface SchemaField {
  name: string;
  type: SchemaFieldType;
  required: boolean;
  description?: string;
  validations: FieldValidation[];
  confidenceThreshold?: number;
  defaultValue?: any;
}

export enum SchemaFieldType {
  TEXT = 'text',
  NUMBER = 'number',
  DATE = 'date',
  BOOLEAN = 'boolean',
  EMAIL = 'email',
  PHONE = 'phone',
  CURRENCY = 'currency',
  ENUM = 'enum',
  ARRAY = 'array',
  OBJECT = 'object'
}

export interface FieldValidation {
  type: ValidationType;
  value?: any;
  message?: string;
}

export enum ValidationType {
  MIN_LENGTH = 'minLength',
  MAX_LENGTH = 'maxLength',
  PATTERN = 'pattern',
  MIN_VALUE = 'minValue',
  MAX_VALUE = 'maxValue',
  ENUM_VALUES = 'enumValues',
  FORMAT = 'format'
}

export interface CreateSchemaDto {
  name: string;
  description?: string;
  fields: SchemaField[];
  globalConfidenceThreshold?: number;
}

export interface UpdateSchemaDto {
  name?: string;
  description?: string;
  fields?: SchemaField[];
  globalConfidenceThreshold?: number;
}

export class SchemaService {
  private validator: SchemaValidator;

  constructor() {
    this.validator = new SchemaValidator();
  }

  async create(userId: string, workspaceId: string, data: CreateSchemaDto) {
    const schema = await prisma.schema.create({
      data: {
        name: data.name,
        description: data.description,
        version: '1.0.0',
        workspaceId,
        fields: data.fields as any,
        globalConfidenceThreshold: data.globalConfidenceThreshold,
        createdBy: userId,
      },
    });

    logger.info('Schema created', { schemaId: schema.id, name: schema.name });
    return schema;
  }

  async findAll(workspaceId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [schemas, total] = await Promise.all([
      prisma.schema.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.schema.count({
        where: { workspaceId },
      }),
    ]);

    return {
      schemas,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, workspaceId: string) {
    const schema = await prisma.schema.findFirst({
      where: { id, workspaceId },
      include: {
        workflows: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    });

    if (!schema) {
      throw new NotFoundError('Schema', id);
    }

    return schema;
  }

  async update(id: string, workspaceId: string, data: UpdateSchemaDto) {
    // Verify schema exists and belongs to workspace
    await this.findOne(id, workspaceId);

    const updated = await prisma.schema.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        fields: data.fields as any,
        globalConfidenceThreshold: data.globalConfidenceThreshold,
      },
    });

    logger.info('Schema updated', { schemaId: id });
    return updated;
  }

  async delete(id: string, workspaceId: string) {
    // Verify schema exists and belongs to workspace
    const schema = await this.findOne(id, workspaceId);

    // Check if schema is used by any workflows
    if (schema.workflows && schema.workflows.length > 0) {
      throw new Error(
        `Cannot delete schema. It is used by ${schema.workflows.length} workflow(s)`
      );
    }

    await prisma.schema.delete({
      where: { id },
    });

    logger.info('Schema deleted', { schemaId: id });
  }

  async validate(id: string, workspaceId: string, data: any): Promise<ValidationResult> {
    const schema = await this.findOne(id, workspaceId);
    const fields = schema.fields as unknown as SchemaField[];

    // Use the SchemaValidator to validate the data
    const result = this.validator.validate(data, {
      id: schema.id,
      name: schema.name,
      description: schema.description || undefined,
      version: schema.version,
      workspaceId: schema.workspaceId,
      fields,
      globalConfidenceThreshold: schema.globalConfidenceThreshold || undefined,
      createdAt: schema.createdAt,
      updatedAt: schema.updatedAt,
    });

    logger.info('Schema validation completed', {
      schemaId: id,
      valid: result.valid,
      errorCount: result.errors.length,
      warningCount: result.warnings.length,
    });

    return result;
  }
}

// Re-export SchemaValidator and its types for convenience
export { SchemaValidator, ValidationResult } from './schema-validator';

// Re-export ConfidenceScorer and its types for convenience
export { ConfidenceScorer, ConfidenceScores, ConfidenceCheckResult } from './confidence-scorer';
