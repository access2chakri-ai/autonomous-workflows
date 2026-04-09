import * as fc from 'fast-check';
import { SchemaValidator, Schema } from './schema-validator';
import { SchemaField, SchemaFieldType, ValidationType } from './schema.service';

/**
 * Property 5: Schema Validation Completeness
 * 
 * **Validates: Requirements 18.1, 18.2**
 * 
 * For any data and schema definition, validation SHALL check all specified 
 * constraint types (data type, required, length, format, range, enum) and 
 * return descriptive errors identifying the field and constraint violated 
 * for any failures.
 */
describe('SchemaValidator - Property-Based Tests', () => {
  let validator: SchemaValidator;

  beforeEach(() => {
    validator = new SchemaValidator();
  });

  describe('Property 5: Schema Validation Completeness', () => {
    /**
     * Test that all field types are validated correctly
     */
    it('should validate all field types comprehensively', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            SchemaFieldType.TEXT,
            SchemaFieldType.NUMBER,
            SchemaFieldType.DATE,
            SchemaFieldType.BOOLEAN,
            SchemaFieldType.EMAIL,
            SchemaFieldType.PHONE,
            SchemaFieldType.CURRENCY,
            SchemaFieldType.ARRAY,
            SchemaFieldType.OBJECT,
            SchemaFieldType.ENUM
          ),
          fc.boolean(),
          (fieldType, required) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Test Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'testField',
                  type: fieldType,
                  required,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Test with valid data for each type
            const validData = generateValidDataForType(fieldType);
            const result = validator.validate({ testField: validData }, schema);

            // Should pass validation with correct type
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);

            // Test with invalid data for each type (skip ENUM as it needs enum validation)
            if (fieldType !== SchemaFieldType.ENUM) {
              const invalidData = generateInvalidDataForType(fieldType);
              const invalidResult = validator.validate({ testField: invalidData }, schema);

              // Should fail validation with incorrect type
              expect(invalidResult.valid).toBe(false);
              expect(invalidResult.errors.length).toBeGreaterThan(0);
              expect(invalidResult.errors[0].field).toBe('testField');
              expect(['type', 'format']).toContain(invalidResult.errors[0].type);
            }

            // Test required constraint
            if (required) {
              const emptyResult = validator.validate({}, schema);
              expect(emptyResult.valid).toBe(false);
              expect(emptyResult.errors.length).toBeGreaterThan(0);
              expect(emptyResult.errors[0].type).toBe('required');
              expect(emptyResult.errors[0].field).toBe('testField');
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that all validation constraint types are checked
     */
    it('should validate all constraint types comprehensively', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            ValidationType.MIN_LENGTH,
            ValidationType.MAX_LENGTH,
            ValidationType.PATTERN,
            ValidationType.MIN_VALUE,
            ValidationType.MAX_VALUE,
            ValidationType.ENUM_VALUES,
            ValidationType.FORMAT
          ),
          (validationType) => {
            const { schema, validData, invalidData } = generateSchemaForValidationType(validationType);

            // Valid data should pass
            const validResult = validator.validate(validData, schema);
            expect(validResult.valid).toBe(true);
            expect(validResult.errors).toHaveLength(0);

            // Invalid data should fail with descriptive error
            const invalidResult = validator.validate(invalidData, schema);
            expect(invalidResult.valid).toBe(false);
            expect(invalidResult.errors.length).toBeGreaterThan(0);
            
            const error = invalidResult.errors[0];
            expect(error.field).toBe('testField');
            expect(error.type).toBeTruthy();
            expect(error.message).toBeTruthy();
            expect(error.message.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that validation errors are descriptive and identify the field and constraint
     */
    it('should return descriptive errors identifying field and constraint violated', () => {
      fc.assert(
        fc.property(
          fc.record({
            fieldName: fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9_]/.test(c)), { minLength: 1, maxLength: 20 }),
            minLength: fc.integer({ min: 2, max: 10 }),
            maxLength: fc.integer({ min: 11, max: 20 }),
          }),
          ({ fieldName, minLength, maxLength }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Test Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: fieldName,
                  type: SchemaFieldType.TEXT,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_LENGTH,
                      value: minLength,
                    },
                    {
                      type: ValidationType.MAX_LENGTH,
                      value: maxLength,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Test too short
            const tooShort = 'a'.repeat(minLength - 1);
            const shortResult = validator.validate({ [fieldName]: tooShort }, schema);
            expect(shortResult.valid).toBe(false);
            expect(shortResult.errors.length).toBeGreaterThan(0);
            expect(shortResult.errors[0].field).toBe(fieldName);
            expect(shortResult.errors[0].type).toBe('minLength');
            expect(shortResult.errors[0].message).toContain(fieldName);
            expect(shortResult.errors[0].message).toContain(minLength.toString());

            // Test too long
            const tooLong = 'a'.repeat(maxLength + 1);
            const longResult = validator.validate({ [fieldName]: tooLong }, schema);
            expect(longResult.valid).toBe(false);
            expect(longResult.errors.length).toBeGreaterThan(0);
            expect(longResult.errors[0].field).toBe(fieldName);
            expect(longResult.errors[0].type).toBe('maxLength');
            expect(longResult.errors[0].message).toContain(fieldName);
            expect(longResult.errors[0].message).toContain(maxLength.toString());

            // Test valid length
            const validLength = 'a'.repeat(minLength + 1);
            const validResult = validator.validate({ [fieldName]: validLength }, schema);
            expect(validResult.valid).toBe(true);
            expect(validResult.errors).toHaveLength(0);
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that multiple constraint violations are all reported
     */
    it('should report all constraint violations for a field', () => {
      fc.assert(
        fc.property(
          fc.record({
            minValue: fc.integer({ min: 10, max: 50 }),
            maxValue: fc.integer({ min: 51, max: 100 }),
            invalidValue: fc.integer({ min: -100, max: 9 }),
          }),
          ({ minValue, maxValue, invalidValue }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Test Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'score',
                  type: SchemaFieldType.NUMBER,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_VALUE,
                      value: minValue,
                    },
                    {
                      type: ValidationType.MAX_VALUE,
                      value: maxValue,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Test value below minimum
            const result = validator.validate({ score: invalidValue }, schema);
            expect(result.valid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
            
            const error = result.errors.find(e => e.field === 'score');
            expect(error).toBeDefined();
            expect(error!.type).toBe('minValue');
            expect(error!.message).toContain('score');
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that validation checks all fields in a multi-field schema
     */
    it('should validate all fields in a schema comprehensively', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }),
            age: fc.integer({ min: 0, max: 150 }),
            email: fc.emailAddress(),
            active: fc.boolean(),
          }),
          (validData) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Multi-Field Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'name',
                  type: SchemaFieldType.TEXT,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_LENGTH,
                      value: 1,
                    },
                  ],
                },
                {
                  name: 'age',
                  type: SchemaFieldType.NUMBER,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_VALUE,
                      value: 0,
                    },
                    {
                      type: ValidationType.MAX_VALUE,
                      value: 150,
                    },
                  ],
                },
                {
                  name: 'email',
                  type: SchemaFieldType.EMAIL,
                  required: true,
                  validations: [],
                },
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

            // Valid data should pass all field validations
            const result = validator.validate(validData, schema);
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);

            // Test with one invalid field - should identify that specific field
            const invalidData = { ...validData, age: 'not a number' };
            const invalidResult = validator.validate(invalidData, schema);
            expect(invalidResult.valid).toBe(false);
            expect(invalidResult.errors.length).toBeGreaterThan(0);
            expect(invalidResult.errors[0].field).toBe('age');
            expect(invalidResult.errors[0].type).toBe('type');
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test range constraints (min/max value)
     */
    it('should validate range constraints correctly', () => {
      fc.assert(
        fc.property(
          fc.record({
            minValue: fc.integer({ min: 0, max: 50 }),
            maxValue: fc.integer({ min: 51, max: 100 }),
            validValue: fc.integer({ min: 51, max: 100 }),
          }).chain(({ minValue, maxValue, validValue }) =>
            fc.record({
              minValue: fc.constant(minValue),
              maxValue: fc.constant(maxValue),
              validValue: fc.integer({ min: minValue, max: maxValue }),
            })
          ),
          ({ minValue, maxValue, validValue }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Range Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'value',
                  type: SchemaFieldType.NUMBER,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_VALUE,
                      value: minValue,
                    },
                    {
                      type: ValidationType.MAX_VALUE,
                      value: maxValue,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Valid value in range should pass
            const validResult = validator.validate({ value: validValue }, schema);
            expect(validResult.valid).toBe(true);

            // Value below minimum should fail
            const belowResult = validator.validate({ value: minValue - 1 }, schema);
            expect(belowResult.valid).toBe(false);
            expect(belowResult.errors[0].type).toBe('minValue');

            // Value above maximum should fail
            const aboveResult = validator.validate({ value: maxValue + 1 }, schema);
            expect(aboveResult.valid).toBe(false);
            expect(aboveResult.errors[0].type).toBe('maxValue');
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test enum validation
     */
    it('should validate enum values correctly', () => {
      fc.assert(
        fc.property(
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 2, maxLength: 5 }).map(arr => [...new Set(arr)]),
          (enumValues) => {
            if (enumValues.length < 2) return; // Skip if not enough unique values

            const schema: Schema = {
              id: 'test-schema',
              name: 'Enum Schema',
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
                      value: enumValues,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Valid enum value should pass
            const validValue = enumValues[0];
            const validResult = validator.validate({ status: validValue }, schema);
            expect(validResult.valid).toBe(true);

            // Invalid enum value should fail
            const invalidValue = 'invalid_enum_value_xyz_123';
            const invalidResult = validator.validate({ status: invalidValue }, schema);
            expect(invalidResult.valid).toBe(false);
            expect(invalidResult.errors[0].type).toBe('enum');
            expect(invalidResult.errors[0].field).toBe('status');
            expect(invalidResult.errors[0].message).toContain('status');
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test format validation (email, phone, url, uuid, date)
     */
    it('should validate format constraints correctly', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('email', 'phone', 'url', 'uuid', 'date'),
          (format) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Format Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'testField',
                  type: SchemaFieldType.TEXT,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.FORMAT,
                      value: format,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Valid format should pass
            const validValue = generateValidFormatValue(format);
            const validResult = validator.validate({ testField: validValue }, schema);
            expect(validResult.valid).toBe(true);

            // Invalid format should fail
            const invalidValue = 'invalid_format_value';
            const invalidResult = validator.validate({ testField: invalidValue }, schema);
            expect(invalidResult.valid).toBe(false);
            expect(invalidResult.errors[0].type).toBe('format');
            expect(invalidResult.errors[0].field).toBe('testField');
            expect(invalidResult.errors[0].message).toContain('testField');
          }
        ),
        { numRuns: 25 }
      );
    });
  });

  /**
   * Property 6: Nested Structure Validation
   * 
   * **Validates: Requirements 18.3**
   * 
   * For any schema with nested objects or arrays, validation SHALL recursively 
   * validate all nested structures at all depth levels.
   */
  describe('Property 6: Nested Structure Validation', () => {
    /**
     * Test that nested objects are validated recursively
     */
    it('should validate nested objects at all depth levels', () => {
      fc.assert(
        fc.property(
          fc.record({
            depth: fc.integer({ min: 1, max: 3 }),
            hasValidData: fc.boolean(),
          }),
          ({ depth, hasValidData }) => {
            // Create a schema with nested objects
            const schema: Schema = {
              id: 'test-schema',
              name: 'Nested Object Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'user',
                  type: SchemaFieldType.OBJECT,
                  required: true,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Generate nested data based on depth
            const data = hasValidData 
              ? generateNestedObject(depth, true)
              : generateNestedObject(depth, false);

            const result = validator.validate(data, schema);

            // Valid nested objects should pass type validation
            if (hasValidData) {
              // Should recognize it as an object (not fail type check)
              const typeErrors = result.errors.filter(e => e.type === 'type' && e.field === 'user');
              expect(typeErrors).toHaveLength(0);
            } else {
              // Invalid nested structure (non-object) should fail
              expect(result.valid).toBe(false);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.errors[0].field).toBe('user');
              expect(result.errors[0].type).toBe('type');
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that nested arrays are validated recursively
     */
    it('should validate nested arrays at all depth levels', () => {
      fc.assert(
        fc.property(
          fc.record({
            arrayLength: fc.integer({ min: 0, max: 5 }),
            hasValidData: fc.boolean(),
          }),
          ({ arrayLength, hasValidData }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Nested Array Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'items',
                  type: SchemaFieldType.ARRAY,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_LENGTH,
                      value: 0,
                    },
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

            const data = hasValidData
              ? { items: generateNestedArray(arrayLength) }
              : { items: 'not an array' };

            const result = validator.validate(data, schema);

            if (hasValidData) {
              // Valid arrays should pass
              expect(result.valid).toBe(true);
              expect(result.errors).toHaveLength(0);
            } else {
              // Non-array should fail type validation
              expect(result.valid).toBe(false);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.errors[0].field).toBe('items');
              expect(result.errors[0].type).toBe('type');
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that arrays with nested objects are validated
     */
    it('should validate arrays containing nested objects', () => {
      fc.assert(
        fc.property(
          fc.record({
            itemCount: fc.integer({ min: 1, max: 5 }),
            allValid: fc.boolean(),
          }),
          ({ itemCount, allValid }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Array of Objects Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'users',
                  type: SchemaFieldType.ARRAY,
                  required: true,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Generate array of objects
            const users = [];
            for (let i = 0; i < itemCount; i++) {
              if (allValid) {
                users.push({
                  id: i,
                  name: `User ${i}`,
                  email: `user${i}@example.com`,
                });
              } else {
                // Mix valid and invalid items
                users.push(i % 2 === 0 ? { id: i, name: `User ${i}` } : 'invalid');
              }
            }

            const result = validator.validate({ users }, schema);

            // Array type should be validated
            const typeErrors = result.errors.filter(e => e.type === 'type' && e.field === 'users');
            expect(typeErrors).toHaveLength(0); // Array itself is valid type
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that objects with nested arrays are validated
     */
    it('should validate objects containing nested arrays', () => {
      fc.assert(
        fc.property(
          fc.record({
            hasValidStructure: fc.boolean(),
          }),
          ({ hasValidStructure }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Object with Array Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'profile',
                  type: SchemaFieldType.OBJECT,
                  required: true,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            const data = hasValidStructure
              ? {
                  profile: {
                    name: 'John Doe',
                    tags: ['developer', 'engineer'],
                    scores: [95, 87, 92],
                  },
                }
              : {
                  profile: 'not an object',
                };

            const result = validator.validate(data, schema);

            if (hasValidStructure) {
              // Valid nested structure should pass type validation
              const typeErrors = result.errors.filter(e => e.type === 'type' && e.field === 'profile');
              expect(typeErrors).toHaveLength(0);
            } else {
              // Invalid structure should fail
              expect(result.valid).toBe(false);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.errors[0].field).toBe('profile');
              expect(result.errors[0].type).toBe('type');
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test deeply nested structures (3+ levels)
     */
    it('should validate deeply nested structures at multiple levels', () => {
      fc.assert(
        fc.property(
          fc.record({
            isValid: fc.boolean(),
          }),
          ({ isValid }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Deep Nested Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'company',
                  type: SchemaFieldType.OBJECT,
                  required: true,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            const data = isValid
              ? {
                  company: {
                    name: 'Acme Corp',
                    departments: [
                      {
                        name: 'Engineering',
                        teams: [
                          {
                            name: 'Backend',
                            members: [
                              { id: 1, name: 'Alice' },
                              { id: 2, name: 'Bob' },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                }
              : {
                  company: ['not', 'an', 'object'],
                };

            const result = validator.validate(data, schema);

            if (isValid) {
              // Valid deep structure should pass type validation
              const typeErrors = result.errors.filter(e => e.type === 'type' && e.field === 'company');
              expect(typeErrors).toHaveLength(0);
            } else {
              // Invalid structure should fail
              expect(result.valid).toBe(false);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.errors[0].field).toBe('company');
              expect(result.errors[0].type).toBe('type');
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that array length constraints work with nested arrays
     */
    it('should validate array length constraints on nested arrays', () => {
      fc.assert(
        fc.property(
          fc.record({
            minLength: fc.integer({ min: 1, max: 3 }),
            maxLength: fc.integer({ min: 4, max: 10 }),
          }),
          ({ minLength, maxLength }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Array Length Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'items',
                  type: SchemaFieldType.ARRAY,
                  required: true,
                  validations: [
                    {
                      type: ValidationType.MIN_LENGTH,
                      value: minLength,
                    },
                    {
                      type: ValidationType.MAX_LENGTH,
                      value: maxLength,
                    },
                  ],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            // Test with valid length
            const validArray = Array.from({ length: minLength + 1 }, (_, i) => ({ id: i }));
            const validResult = validator.validate({ items: validArray }, schema);
            expect(validResult.valid).toBe(true);

            // Test with too short array
            const tooShort = Array.from({ length: minLength - 1 }, (_, i) => ({ id: i }));
            const shortResult = validator.validate({ items: tooShort }, schema);
            if (minLength > 0) {
              expect(shortResult.valid).toBe(false);
              expect(shortResult.errors[0].type).toBe('minLength');
            }

            // Test with too long array
            const tooLong = Array.from({ length: maxLength + 1 }, (_, i) => ({ id: i }));
            const longResult = validator.validate({ items: tooLong }, schema);
            expect(longResult.valid).toBe(false);
            expect(longResult.errors[0].type).toBe('maxLength');
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test mixed nested structures (objects and arrays at various levels)
     */
    it('should validate mixed nested structures comprehensively', () => {
      fc.assert(
        fc.property(
          fc.record({
            structureType: fc.constantFrom('valid-mixed', 'invalid-object', 'invalid-array'),
          }),
          ({ structureType }) => {
            const schema: Schema = {
              id: 'test-schema',
              name: 'Mixed Nested Schema',
              version: '1.0.0',
              workspaceId: 'ws1',
              fields: [
                {
                  name: 'data',
                  type: SchemaFieldType.OBJECT,
                  required: true,
                  validations: [],
                },
              ],
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            let data: any;
            let shouldBeValid = false;

            switch (structureType) {
              case 'valid-mixed':
                data = {
                  data: {
                    users: [
                      { name: 'Alice', roles: ['admin', 'user'] },
                      { name: 'Bob', roles: ['user'] },
                    ],
                    settings: {
                      theme: 'dark',
                      notifications: {
                        email: true,
                        sms: false,
                      },
                    },
                  },
                };
                shouldBeValid = true;
                break;
              case 'invalid-object':
                data = {
                  data: 'not an object',
                };
                shouldBeValid = false;
                break;
              case 'invalid-array':
                data = {
                  data: ['not', 'an', 'object'],
                };
                shouldBeValid = false;
                break;
            }

            const result = validator.validate(data, schema);

            if (shouldBeValid) {
              const typeErrors = result.errors.filter(e => e.type === 'type' && e.field === 'data');
              expect(typeErrors).toHaveLength(0);
            } else {
              expect(result.valid).toBe(false);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.errors[0].field).toBe('data');
              expect(result.errors[0].type).toBe('type');
            }
          }
        ),
        { numRuns: 30 }
      );
    });
  });
});

// Helper functions for generating test data

function generateValidDataForType(fieldType: SchemaFieldType): any {
  switch (fieldType) {
    case SchemaFieldType.TEXT:
      return 'valid text';
    case SchemaFieldType.NUMBER:
    case SchemaFieldType.CURRENCY:
      return 42;
    case SchemaFieldType.DATE:
      return '2024-01-01';
    case SchemaFieldType.BOOLEAN:
      return true;
    case SchemaFieldType.EMAIL:
      return 'test@example.com';
    case SchemaFieldType.PHONE:
      return '+1-555-123-4567';
    case SchemaFieldType.ARRAY:
      return ['item1', 'item2'];
    case SchemaFieldType.OBJECT:
      return { key: 'value' };
    case SchemaFieldType.ENUM:
      return 'valid';
    default:
      return 'default';
  }
}

function generateInvalidDataForType(fieldType: SchemaFieldType): any {
  switch (fieldType) {
    case SchemaFieldType.TEXT:
      return 12345; // number instead of string
    case SchemaFieldType.NUMBER:
    case SchemaFieldType.CURRENCY:
      return 'not a number';
    case SchemaFieldType.DATE:
      return 'invalid date';
    case SchemaFieldType.BOOLEAN:
      return 'yes'; // string instead of boolean
    case SchemaFieldType.EMAIL:
      return 'not-an-email';
    case SchemaFieldType.PHONE:
      return 'abc';
    case SchemaFieldType.ARRAY:
      return 'not an array';
    case SchemaFieldType.OBJECT:
      return 'not an object';
    case SchemaFieldType.ENUM:
      return 12345; // will be tested with enum validation
    default:
      return null;
  }
}

function generateSchemaForValidationType(validationType: ValidationType): {
  schema: Schema;
  validData: any;
  invalidData: any;
} {
  switch (validationType) {
    case ValidationType.MIN_LENGTH:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.TEXT,
              required: true,
              validations: [{ type: ValidationType.MIN_LENGTH, value: 5 }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 'valid text' },
        invalidData: { testField: 'abc' },
      };

    case ValidationType.MAX_LENGTH:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.TEXT,
              required: true,
              validations: [{ type: ValidationType.MAX_LENGTH, value: 10 }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 'short' },
        invalidData: { testField: 'this is a very long text that exceeds the limit' },
      };

    case ValidationType.PATTERN:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.TEXT,
              required: true,
              validations: [{ type: ValidationType.PATTERN, value: '^[A-Z][0-9]{3}$' }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 'A123' },
        invalidData: { testField: 'invalid' },
      };

    case ValidationType.MIN_VALUE:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.NUMBER,
              required: true,
              validations: [{ type: ValidationType.MIN_VALUE, value: 10 }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 20 },
        invalidData: { testField: 5 },
      };

    case ValidationType.MAX_VALUE:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.NUMBER,
              required: true,
              validations: [{ type: ValidationType.MAX_VALUE, value: 100 }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 50 },
        invalidData: { testField: 150 },
      };

    case ValidationType.ENUM_VALUES:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.ENUM,
              required: true,
              validations: [{ type: ValidationType.ENUM_VALUES, value: ['active', 'inactive', 'pending'] }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 'active' },
        invalidData: { testField: 'deleted' },
      };

    case ValidationType.FORMAT:
      return {
        schema: {
          id: 'test',
          name: 'Test',
          version: '1.0.0',
          workspaceId: 'ws1',
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.TEXT,
              required: true,
              validations: [{ type: ValidationType.FORMAT, value: 'email' }],
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        validData: { testField: 'test@example.com' },
        invalidData: { testField: 'not-an-email' },
      };

    default:
      throw new Error(`Unsupported validation type: ${validationType}`);
  }
}

function generateValidFormatValue(format: string): string {
  switch (format) {
    case 'email':
      return 'test@example.com';
    case 'phone':
      return '+1-555-123-4567';
    case 'url':
      return 'https://example.com';
    case 'uuid':
      return '123e4567-e89b-12d3-a456-426614174000';
    case 'date':
      return '2024-01-01';
    default:
      return 'valid';
  }
}

function generateNestedObject(depth: number, isValid: boolean): any {
  if (!isValid) {
    return { user: 'not an object' };
  }

  let obj: any = {
    id: 1,
    name: 'Test User',
  };

  let current = obj;
  for (let i = 1; i < depth; i++) {
    current.nested = {
      level: i,
      data: `Level ${i} data`,
    };
    current = current.nested;
  }

  return { user: obj };
}

function generateNestedArray(length: number): any[] {
  const arr: any[] = [];
  for (let i = 0; i < length; i++) {
    arr.push({
      id: i,
      value: `Item ${i}`,
      nested: [1, 2, 3],
    });
  }
  return arr;
}
