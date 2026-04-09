import * as fc from 'fast-check';
import { SchemaFieldType, ValidationType, SchemaField, CreateSchemaDto } from './schema.service';

/**
 * Property-Based Test: Schema Serialization Round-Trip
 * 
 * **Validates: Requirements 31.1, 31.3**
 * 
 * Property: For any valid Schema object, serializing to JSON then parsing back
 * SHALL produce an equivalent Schema object with all fields, validations, and
 * thresholds preserved.
 */

// Arbitrary generators for Schema components
const fieldValidationArbitrary = fc.record({
  type: fc.constantFrom(...Object.values(ValidationType)),
  value: fc.oneof(
    fc.integer({ min: 0, max: 1000 }),
    fc.string({ minLength: 1, maxLength: 50 }),
    fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 })
  ),
  message: fc.option(fc.string({ minLength: 5, maxLength: 100 }), { nil: undefined }),
});

const schemaFieldArbitrary = fc.record({
  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
  type: fc.constantFrom(...Object.values(SchemaFieldType)),
  required: fc.boolean(),
  description: fc.option(fc.string({ minLength: 5, maxLength: 200 }), { nil: undefined }),
  validations: fc.array(fieldValidationArbitrary, { maxLength: 3 }),
  confidenceThreshold: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
  defaultValue: fc.option(
    fc.oneof(
      fc.string(),
      fc.integer(),
      fc.boolean(),
      fc.constant(null)
    ),
    { nil: undefined }
  ),
});

const schemaArbitrary = fc.record({
  name: fc.string({ minLength: 1, maxLength: 100 }),
  description: fc.option(fc.string({ minLength: 5, maxLength: 500 }), { nil: undefined }),
  fields: fc.array(schemaFieldArbitrary, { minLength: 1, maxLength: 10 }),
  globalConfidenceThreshold: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
});

// Serialization functions
function serializeSchema(schema: CreateSchemaDto): string {
  return JSON.stringify(schema);
}

function parseSchema(json: string): CreateSchemaDto {
  return JSON.parse(json);
}

// Deep equality check for schemas
function schemasAreEqual(schema1: CreateSchemaDto, schema2: CreateSchemaDto): boolean {
  // Compare primitive fields
  if (schema1.name !== schema2.name) return false;
  if (schema1.description !== schema2.description) return false;
  if (schema1.globalConfidenceThreshold !== schema2.globalConfidenceThreshold) return false;

  // Compare fields array
  if (schema1.fields.length !== schema2.fields.length) return false;

  for (let i = 0; i < schema1.fields.length; i++) {
    const field1 = schema1.fields[i];
    const field2 = schema2.fields[i];

    if (field1.name !== field2.name) return false;
    if (field1.type !== field2.type) return false;
    if (field1.required !== field2.required) return false;
    if (field1.description !== field2.description) return false;
    if (field1.confidenceThreshold !== field2.confidenceThreshold) return false;
    
    // Compare defaultValue (handle undefined vs null)
    if (field1.defaultValue !== field2.defaultValue) {
      // Special case: undefined becomes null in JSON serialization
      if (!(field1.defaultValue === undefined && field2.defaultValue === undefined)) {
        return false;
      }
    }

    // Compare validations
    if (field1.validations.length !== field2.validations.length) return false;

    for (let j = 0; j < field1.validations.length; j++) {
      const val1 = field1.validations[j];
      const val2 = field2.validations[j];

      if (val1.type !== val2.type) return false;
      if (val1.message !== val2.message) return false;

      // Deep compare validation values (can be arrays)
      if (JSON.stringify(val1.value) !== JSON.stringify(val2.value)) return false;
    }
  }

  return true;
}

describe('Schema Serialization Round-Trip Property Test', () => {
  it('should preserve all schema data through JSON serialization round-trip', () => {
    fc.assert(
      fc.property(schemaArbitrary, (schema) => {
        // Serialize to JSON
        const json = serializeSchema(schema);

        // Parse back from JSON
        const parsedSchema = parseSchema(json);

        // Verify equivalence
        return schemasAreEqual(schema, parsedSchema);
      }),
      {
        numRuns: 100,
        verbose: true,
      }
    );
  });

  it('should handle edge cases: empty descriptions, no thresholds, minimal validations', () => {
    fc.assert(
      fc.property(schemaArbitrary, (schema) => {
        // Test with edge case modifications
        const edgeCaseSchema = {
          ...schema,
          description: undefined,
          globalConfidenceThreshold: undefined,
          fields: schema.fields.map(f => ({
            ...f,
            description: undefined,
            confidenceThreshold: undefined,
            defaultValue: undefined,
            validations: [],
          })),
        };

        const json = serializeSchema(edgeCaseSchema);
        const parsedSchema = parseSchema(json);

        return schemasAreEqual(edgeCaseSchema, parsedSchema);
      }),
      {
        numRuns: 50,
      }
    );
  });

  it('should handle schemas with maximum complexity', () => {
    fc.assert(
      fc.property(schemaArbitrary, (schema) => {
        // Test with maximum complexity
        const complexSchema = {
          ...schema,
          description: 'A'.repeat(500),
          globalConfidenceThreshold: 95,
          fields: schema.fields.map(f => ({
            ...f,
            description: 'B'.repeat(200),
            confidenceThreshold: 85,
            validations: [
              { type: ValidationType.MIN_LENGTH, value: 5, message: 'Too short' },
              { type: ValidationType.MAX_LENGTH, value: 100, message: 'Too long' },
              { type: ValidationType.PATTERN, value: '^[A-Z]', message: 'Must start with uppercase' },
            ],
          })),
        };

        const json = serializeSchema(complexSchema);
        const parsedSchema = parseSchema(json);

        return schemasAreEqual(complexSchema, parsedSchema);
      }),
      {
        numRuns: 50,
      }
    );
  });

  it('should preserve all field types correctly', () => {
    const allFieldTypes = Object.values(SchemaFieldType);

    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 50 }), (schemaName) => {
        const schema: CreateSchemaDto = {
          name: schemaName,
          fields: allFieldTypes.map((type, index) => ({
            name: `field_${index}_${type}`,
            type: type,
            required: index % 2 === 0,
            validations: [],
          })),
        };

        const json = serializeSchema(schema);
        const parsedSchema = parseSchema(json);

        return schemasAreEqual(schema, parsedSchema);
      }),
      {
        numRuns: 20,
      }
    );
  });

  it('should preserve all validation types correctly', () => {
    const allValidationTypes = Object.values(ValidationType);

    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 50 }), (schemaName) => {
        const schema: CreateSchemaDto = {
          name: schemaName,
          fields: [
            {
              name: 'testField',
              type: SchemaFieldType.TEXT,
              required: true,
              validations: allValidationTypes.map(type => ({
                type: type,
                value: type === ValidationType.ENUM_VALUES ? ['A', 'B', 'C'] : 10,
                message: `Validation for ${type}`,
              })),
            },
          ],
        };

        const json = serializeSchema(schema);
        const parsedSchema = parseSchema(json);

        return schemasAreEqual(schema, parsedSchema);
      }),
      {
        numRuns: 20,
      }
    );
  });
});
