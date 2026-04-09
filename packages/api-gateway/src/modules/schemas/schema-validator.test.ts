import { SchemaValidator, Schema, ValidationResult } from './schema-validator';
import { SchemaField, SchemaFieldType, ValidationType } from './schema.service';

describe('SchemaValidator', () => {
  let validator: SchemaValidator;

  beforeEach(() => {
    validator = new SchemaValidator();
  });

  describe('validate', () => {
    it('should validate required text field', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'name',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { name: 'John Doe' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);

      const invalidData = { name: '' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors).toHaveLength(1);
      expect(result2.errors[0].type).toBe('required');
    });

    it('should validate number field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { age: 25 };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { age: 'not a number' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate boolean field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'active',
            type: SchemaFieldType.BOOLEAN,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { active: true };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { active: 'yes' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate date field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'birthdate',
            type: SchemaFieldType.DATE,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { birthdate: '2000-01-01' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { birthdate: 'not a date' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate email field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { email: 'test@example.com' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { email: 'not-an-email' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should validate phone field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'phone',
            type: SchemaFieldType.PHONE,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { phone: '+1-555-123-4567' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { phone: 'abc' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should validate currency field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'price',
            type: SchemaFieldType.CURRENCY,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { price: 99.99 };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { price: 'not a number' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate array field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'tags',
            type: SchemaFieldType.ARRAY,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { tags: ['tag1', 'tag2'] };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { tags: 'not an array' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate object field type', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'metadata',
            type: SchemaFieldType.OBJECT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { metadata: { key: 'value' } };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { metadata: 'not an object' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('type');
    });

    it('should validate minLength constraint for strings', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'username',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 3,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { username: 'john' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { username: 'ab' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minLength');
    });

    it('should validate maxLength constraint for strings', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'code',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MAX_LENGTH,
                value: 10,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { code: 'ABC123' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { code: 'ABCDEFGHIJK' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('maxLength');
    });

    it('should validate pattern constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'zipcode',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.PATTERN,
                value: '^\\d{5}$',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { zipcode: '12345' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { zipcode: 'ABCDE' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('pattern');
    });

    it('should validate minValue constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_VALUE,
                value: 18,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { age: 25 };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { age: 15 };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minValue');
    });

    it('should validate maxValue constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'discount',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MAX_VALUE,
                value: 100,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { discount: 50 };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { discount: 150 };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('maxValue');
    });

    it('should validate enumValues constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'status',
            type: SchemaFieldType.ENUM,
            required: true,
            validations: [
              {
                type: ValidationType.ENUM_VALUES,
                value: ['active', 'inactive', 'pending'],
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { status: 'active' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { status: 'deleted' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('enum');
    });

    it('should validate format constraint for email', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'contact',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.FORMAT,
                value: 'email',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { contact: 'user@example.com' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { contact: 'invalid-email' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should skip validation for optional fields when not provided', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'nickname',
            type: SchemaFieldType.TEXT,
            required: false,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 3,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = {};
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate multiple fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'name',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
          },
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_VALUE,
                value: 18,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
        age: 25,
      };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = {
        name: '',
        email: 'invalid',
        age: 15,
      };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors.length).toBeGreaterThan(0);
    });

    it('should use custom error messages when provided', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'password',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 8,
                message: 'Password must be at least 8 characters long',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const invalidData = { password: 'short' };
      const result = validator.validate(invalidData, schema);
      expect(result.valid).toBe(false);
      expect(result.errors[0].message).toBe('Password must be at least 8 characters long');
    });
  });

  describe('validateField', () => {
    it('should validate a single field', () => {
      const field: SchemaField = {
        name: 'email',
        type: SchemaFieldType.EMAIL,
        required: true,
        validations: [],
      };

      const result = validator.validateField('test@example.com', field);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);

      const result2 = validator.validateField('invalid-email', field);
      expect(result2.valid).toBe(false);
      expect(result2.errors).toHaveLength(1);
    });

    it('should validate field with multiple constraints', () => {
      const field: SchemaField = {
        name: 'username',
        type: SchemaFieldType.TEXT,
        required: true,
        validations: [
          {
            type: ValidationType.MIN_LENGTH,
            value: 3,
          },
          {
            type: ValidationType.MAX_LENGTH,
            value: 20,
          },
          {
            type: ValidationType.PATTERN,
            value: '^[a-zA-Z0-9_]+$',
          },
        ],
      };

      const result = validator.validateField('john_doe', field);
      expect(result.valid).toBe(true);

      const result2 = validator.validateField('ab', field);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minLength');

      const result3 = validator.validateField('john@doe', field);
      expect(result3.valid).toBe(false);
      expect(result3.errors[0].type).toBe('pattern');
    });
  });

  describe('array validation', () => {
    it('should validate minLength for arrays', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'tags',
            type: SchemaFieldType.ARRAY,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 2,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { tags: ['tag1', 'tag2'] };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { tags: ['tag1'] };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minLength');
    });

    it('should validate maxLength for arrays', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'tags',
            type: SchemaFieldType.ARRAY,
            required: true,
            validations: [
              {
                type: ValidationType.MAX_LENGTH,
                value: 3,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { tags: ['tag1', 'tag2'] };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { tags: ['tag1', 'tag2', 'tag3', 'tag4'] };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('maxLength');
    });
  });

  describe('format validation', () => {
    it('should validate URL format', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'website',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.FORMAT,
                value: 'url',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { website: 'https://example.com' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { website: 'not-a-url' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should validate UUID format', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'id',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.FORMAT,
                value: 'uuid',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { id: '123e4567-e89b-12d3-a456-426614174000' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { id: 'not-a-uuid' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should validate phone format', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'contact',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.FORMAT,
                value: 'phone',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { contact: '+1-555-123-4567' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { contact: 'abc' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });

    it('should validate date format', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'eventDate',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.FORMAT,
                value: 'date',
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const validData = { eventDate: '2024-01-15' };
      const result = validator.validate(validData, schema);
      expect(result.valid).toBe(true);

      const invalidData = { eventDate: 'not-a-date' };
      const result2 = validator.validate(invalidData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('format');
    });
  });

  describe('edge cases', () => {
    it('should handle null values for required fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'name',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { name: null };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(false);
      expect(result.errors[0].type).toBe('required');
      expect(result.errors[0].field).toBe('name');
    });

    it('should handle undefined values for required fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = {};
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(false);
      expect(result.errors[0].type).toBe('required');
      expect(result.errors[0].field).toBe('email');
    });

    it('should handle empty strings for required fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'description',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { description: '' };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(false);
      expect(result.errors[0].type).toBe('required');
    });

    it('should handle null values for optional fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'nickname',
            type: SchemaFieldType.TEXT,
            required: false,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { nickname: null };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle boundary values for minValue constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_VALUE,
                value: 18,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Exactly at boundary
      const boundaryData = { age: 18 };
      const result1 = validator.validate(boundaryData, schema);
      expect(result1.valid).toBe(true);

      // Just below boundary
      const belowData = { age: 17 };
      const result2 = validator.validate(belowData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minValue');

      // Just above boundary
      const aboveData = { age: 19 };
      const result3 = validator.validate(aboveData, schema);
      expect(result3.valid).toBe(true);
    });

    it('should handle boundary values for maxValue constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'percentage',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MAX_VALUE,
                value: 100,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Exactly at boundary
      const boundaryData = { percentage: 100 };
      const result1 = validator.validate(boundaryData, schema);
      expect(result1.valid).toBe(true);

      // Just above boundary
      const aboveData = { percentage: 101 };
      const result2 = validator.validate(aboveData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('maxValue');

      // Just below boundary
      const belowData = { percentage: 99 };
      const result3 = validator.validate(belowData, schema);
      expect(result3.valid).toBe(true);
    });

    it('should handle boundary values for minLength constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'code',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 5,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Exactly at boundary
      const boundaryData = { code: '12345' };
      const result1 = validator.validate(boundaryData, schema);
      expect(result1.valid).toBe(true);

      // Just below boundary
      const belowData = { code: '1234' };
      const result2 = validator.validate(belowData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('minLength');

      // Just above boundary
      const aboveData = { code: '123456' };
      const result3 = validator.validate(aboveData, schema);
      expect(result3.valid).toBe(true);
    });

    it('should handle boundary values for maxLength constraint', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'code',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MAX_LENGTH,
                value: 10,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Exactly at boundary
      const boundaryData = { code: '1234567890' };
      const result1 = validator.validate(boundaryData, schema);
      expect(result1.valid).toBe(true);

      // Just above boundary
      const aboveData = { code: '12345678901' };
      const result2 = validator.validate(aboveData, schema);
      expect(result2.valid).toBe(false);
      expect(result2.errors[0].type).toBe('maxLength');

      // Just below boundary
      const belowData = { code: '123456789' };
      const result3 = validator.validate(belowData, schema);
      expect(result3.valid).toBe(true);
    });

    it('should handle zero values for number fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'count',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { count: 0 };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
    });

    it('should handle negative numbers', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'temperature',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { temperature: -10 };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
    });

    it('should handle empty arrays', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'tags',
            type: SchemaFieldType.ARRAY,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { tags: [] };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
    });

    it('should handle empty objects', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'metadata',
            type: SchemaFieldType.OBJECT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { metadata: {} };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
    });

    it('should reject arrays when object is expected', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'metadata',
            type: SchemaFieldType.OBJECT,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { metadata: [] };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(false);
      expect(result.errors[0].type).toBe('type');
    });

    it('should handle numeric strings for number fields', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'price',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { price: '123.45' };
      const result = validator.validate(data, schema);
      expect(result.valid).toBe(true);
    });

    it('should handle various date formats', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'date',
            type: SchemaFieldType.DATE,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // ISO format
      const isoData = { date: '2024-01-15T10:30:00Z' };
      const result1 = validator.validate(isoData, schema);
      expect(result1.valid).toBe(true);

      // Date only
      const dateOnlyData = { date: '2024-01-15' };
      const result2 = validator.validate(dateOnlyData, schema);
      expect(result2.valid).toBe(true);

      // Timestamp
      const timestampData = { date: new Date().toISOString() };
      const result3 = validator.validate(timestampData, schema);
      expect(result3.valid).toBe(true);
    });

    it('should handle special characters in email validation', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Valid emails with special characters
      const validEmails = [
        'user+tag@example.com',
        'user.name@example.com',
        'user_name@example.com',
        'user123@example.co.uk',
      ];

      validEmails.forEach((email) => {
        const data = { email };
        const result = validator.validate(data, schema);
        expect(result.valid).toBe(true);
      });

      // Invalid emails
      const invalidEmails = ['@example.com', 'user@', 'user', 'user@.com', 'user @example.com'];

      invalidEmails.forEach((email) => {
        const data = { email };
        const result = validator.validate(data, schema);
        expect(result.valid).toBe(false);
      });
    });

    it('should handle international phone numbers', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'phone',
            type: SchemaFieldType.PHONE,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Valid phone formats
      const validPhones = [
        '+1-555-123-4567',
        '(555) 123-4567',
        '555-123-4567',
        '+44 20 7123 4567',
        '1234567890',
      ];

      validPhones.forEach((phone) => {
        const data = { phone };
        const result = validator.validate(data, schema);
        expect(result.valid).toBe(true);
      });
    });
  });

  describe('error message generation', () => {
    it('should generate descriptive error messages for type mismatches', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { age: 'not a number' };
      const result = validator.validate(data, schema);
      expect(result.errors[0].message).toContain('age');
      expect(result.errors[0].message).toContain('number');
    });

    it('should generate descriptive error messages for constraint violations', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'username',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 5,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { username: 'abc' };
      const result = validator.validate(data, schema);
      expect(result.errors[0].message).toContain('username');
      expect(result.errors[0].message).toContain('5');
      expect(result.errors[0].message).toContain('characters');
    });

    it('should include field value in error for debugging', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'status',
            type: SchemaFieldType.ENUM,
            required: true,
            validations: [
              {
                type: ValidationType.ENUM_VALUES,
                value: ['active', 'inactive'],
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { status: 'deleted' };
      const result = validator.validate(data, schema);
      expect(result.errors[0].value).toBe('deleted');
      expect(result.errors[0].field).toBe('status');
    });

    it('should generate error messages for all failed validations', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'name',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
          },
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_VALUE,
                value: 18,
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = {
        name: '',
        email: 'invalid-email',
        age: 15,
      };
      const result = validator.validate(data, schema);
      expect(result.errors.length).toBe(3);
      expect(result.errors.map((e) => e.field)).toContain('name');
      expect(result.errors.map((e) => e.field)).toContain('email');
      expect(result.errors.map((e) => e.field)).toContain('age');
    });

    it('should generate enum error message with allowed values', () => {
      const schema: Schema = {
        id: '1',
        name: 'Test Schema',
        version: '1.0.0',
        workspaceId: 'ws1',
        fields: [
          {
            name: 'priority',
            type: SchemaFieldType.ENUM,
            required: true,
            validations: [
              {
                type: ValidationType.ENUM_VALUES,
                value: ['low', 'medium', 'high'],
              },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const data = { priority: 'urgent' };
      const result = validator.validate(data, schema);
      expect(result.errors[0].message).toContain('low');
      expect(result.errors[0].message).toContain('medium');
      expect(result.errors[0].message).toContain('high');
    });
  });
});
