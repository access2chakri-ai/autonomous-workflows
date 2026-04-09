import { SchemaService, SchemaFieldType, ValidationType } from './schema.service';
import { SchemaValidator } from './schema-validator';

describe('Schema Integration Tests', () => {
  describe('SchemaValidator with SchemaService', () => {
    it('should validate data using SchemaValidator through SchemaService', async () => {
      const schemaService = new SchemaService();
      
      // Mock schema data
      const mockSchema = {
        id: 'test-schema-id',
        name: 'Invoice Schema',
        version: '1.0.0',
        workspaceId: 'test-workspace',
        fields: [
          {
            name: 'invoiceNumber',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_LENGTH,
                value: 5,
              },
            ],
          },
          {
            name: 'amount',
            type: SchemaFieldType.CURRENCY,
            required: true,
            validations: [
              {
                type: ValidationType.MIN_VALUE,
                value: 0,
              },
            ],
          },
          {
            name: 'email',
            type: SchemaFieldType.EMAIL,
            required: true,
            validations: [],
          },
        ],
        globalConfidenceThreshold: 80,
        createdBy: 'test-user',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock the findOne method
      schemaService.findOne = jest.fn().mockResolvedValue(mockSchema);

      // Test valid data
      const validData = {
        invoiceNumber: 'INV-12345',
        amount: 1500.50,
        email: 'customer@example.com',
      };

      const result = await schemaService.validate('test-schema-id', 'test-workspace', validData);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(schemaService.findOne).toHaveBeenCalledWith('test-schema-id', 'test-workspace');
    });

    it('should detect validation errors through SchemaService', async () => {
      const schemaService = new SchemaService();
      
      const mockSchema = {
        id: 'test-schema-id',
        name: 'Invoice Schema',
        version: '1.0.0',
        workspaceId: 'test-workspace',
        fields: [
          {
            name: 'invoiceNumber',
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
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      schemaService.findOne = jest.fn().mockResolvedValue(mockSchema);

      // Test invalid data
      const invalidData = {
        invoiceNumber: '',
        email: 'not-an-email',
      };

      const result = await schemaService.validate('test-schema-id', 'test-workspace', invalidData);
      
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      
      // Check for required field error
      const requiredError = result.errors.find(e => e.field === 'invoiceNumber' && e.type === 'required');
      expect(requiredError).toBeDefined();
      
      // Check for email format error
      const emailError = result.errors.find(e => e.field === 'email' && e.type === 'format');
      expect(emailError).toBeDefined();
    });

    it('should handle all field types correctly', async () => {
      const schemaService = new SchemaService();
      
      const mockSchema = {
        id: 'test-schema-id',
        name: 'Complete Schema',
        version: '1.0.0',
        workspaceId: 'test-workspace',
        fields: [
          { name: 'text', type: SchemaFieldType.TEXT, required: true, validations: [] },
          { name: 'number', type: SchemaFieldType.NUMBER, required: true, validations: [] },
          { name: 'date', type: SchemaFieldType.DATE, required: true, validations: [] },
          { name: 'boolean', type: SchemaFieldType.BOOLEAN, required: true, validations: [] },
          { name: 'email', type: SchemaFieldType.EMAIL, required: true, validations: [] },
          { name: 'phone', type: SchemaFieldType.PHONE, required: true, validations: [] },
          { name: 'currency', type: SchemaFieldType.CURRENCY, required: true, validations: [] },
          { name: 'array', type: SchemaFieldType.ARRAY, required: true, validations: [] },
          { name: 'object', type: SchemaFieldType.OBJECT, required: true, validations: [] },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      schemaService.findOne = jest.fn().mockResolvedValue(mockSchema);

      const validData = {
        text: 'Hello',
        number: 42,
        date: '2024-01-01',
        boolean: true,
        email: 'test@example.com',
        phone: '+1-555-123-4567',
        currency: 99.99,
        array: [1, 2, 3],
        object: { key: 'value' },
      };

      const result = await schemaService.validate('test-schema-id', 'test-workspace', validData);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle all validation rules correctly', async () => {
      const schemaService = new SchemaService();
      
      const mockSchema = {
        id: 'test-schema-id',
        name: 'Validation Rules Schema',
        version: '1.0.0',
        workspaceId: 'test-workspace',
        fields: [
          {
            name: 'username',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              { type: ValidationType.MIN_LENGTH, value: 3 },
              { type: ValidationType.MAX_LENGTH, value: 20 },
              { type: ValidationType.PATTERN, value: '^[a-zA-Z0-9_]+$' },
            ],
          },
          {
            name: 'age',
            type: SchemaFieldType.NUMBER,
            required: true,
            validations: [
              { type: ValidationType.MIN_VALUE, value: 18 },
              { type: ValidationType.MAX_VALUE, value: 100 },
            ],
          },
          {
            name: 'status',
            type: SchemaFieldType.ENUM,
            required: true,
            validations: [
              { type: ValidationType.ENUM_VALUES, value: ['active', 'inactive', 'pending'] },
            ],
          },
          {
            name: 'website',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [
              { type: ValidationType.FORMAT, value: 'url' },
            ],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      schemaService.findOne = jest.fn().mockResolvedValue(mockSchema);

      const validData = {
        username: 'john_doe',
        age: 25,
        status: 'active',
        website: 'https://example.com',
      };

      const result = await schemaService.validate('test-schema-id', 'test-workspace', validData);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('SchemaValidator standalone', () => {
    it('should be usable independently of SchemaService', () => {
      const validator = new SchemaValidator();
      
      const schema = {
        id: '1',
        name: 'Test',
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

      const result = validator.validate({ email: 'test@example.com' }, schema);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });
});
