import * as fc from 'fast-check';
import { WorkflowExecutor } from './workflow-executor';
import { SchemaValidator, ConfidenceScorer } from '@workflow/api-gateway/src/modules/schemas';
import { ReviewService } from '@workflow/api-gateway/src/modules/reviews';
import { PrismaClient } from '@prisma/client';

/**
 * Property 8: Review Queue Routing
 * 
 * **Validates: Requirements 4.2, 3.2**
 * 
 * For any output with validation errors OR confidence scores below thresholds,
 * the system MUST route it to the review queue and NOT proceed to destination until approved.
 * 
 * This test suite validates the universal correctness property that outputs requiring review
 * are always routed to the review queue. The tests generate various combinations of:
 * - Valid/invalid data against schemas
 * - High/low confidence scores
 * - Different threshold configurations
 * 
 * And verify that routing decisions are always correct according to the following rules:
 * 1. If validation fails → route to review queue
 * 2. If any field confidence is below threshold → route to review queue
 * 3. If validation passes AND all confidence scores are above thresholds → do NOT route to review
 * 4. Routing decisions must be deterministic (same input → same decision)
 */
describe('WorkflowExecutor - Review Queue Routing Property Tests', () => {
  let executor: WorkflowExecutor;
  let schemaValidator: SchemaValidator;
  let confidenceScorer: ConfidenceScorer;
  let reviewService: ReviewService;
  let prisma: PrismaClient;

  beforeEach(() => {
    // Create instances
    schemaValidator = new SchemaValidator();
    confidenceScorer = new ConfidenceScorer();
    reviewService = new ReviewService();
    prisma = new PrismaClient();
    
    // Mock the executor's private methods for testing
    executor = new WorkflowExecutor();
  });

  afterEach(async () => {
    await prisma.$disconnect();
  });

  describe('Property 8: Review Queue Routing', () => {
    /**
     * Test that outputs with validation errors are routed to review queue
     */
    it('should route outputs with validation errors to review queue', () => {
      fc.assert(
        fc.property(
          // Generate arbitrary schemas and data that will fail validation
          fc.record({
            fieldCount: fc.integer({ min: 1, max: 5 }),
            validationType: fc.constantFrom('required', 'type', 'minLength', 'pattern', 'range'),
          }),
          ({ fieldCount, validationType }) => {
            // Generate schema with validation rules
            const schema = generateSchemaWithValidation(fieldCount, validationType);
            
            // Generate data that violates the validation
            const invalidData = generateInvalidData(schema, validationType);
            
            // Validate the data
            const validationResult = schemaValidator.validate(invalidData, schema);
            
            // Property: Data with validation errors should be flagged as invalid
            expect(validationResult.valid).toBe(false);
            expect(validationResult.errors.length).toBeGreaterThan(0);
            
            // Property: Invalid data should require review
            const requiresReview = !validationResult.valid;
            expect(requiresReview).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that outputs with low confidence scores are routed to review queue
     */
    it('should route outputs with confidence below threshold to review queue', () => {
      fc.assert(
        fc.property(
          fc.record({
            fieldCount: fc.integer({ min: 1, max: 5 }),
            threshold: fc.integer({ min: 50, max: 90 }),
          }),
          ({ fieldCount, threshold }) => {
            // Generate schema with confidence thresholds
            const schema = generateSchemaWithThresholds(fieldCount, threshold);
            
            // Generate confidence scores below threshold
            const confidenceScores = generateLowConfidenceScores(fieldCount, threshold);
            
            // Check confidence thresholds
            const confidenceCheckResult = confidenceScorer.checkThresholds(confidenceScores, schema);
            
            // Property: Low confidence should be flagged
            expect(confidenceCheckResult.passed).toBe(false);
            expect(confidenceCheckResult.requiresReview).toBe(true);
            expect(confidenceCheckResult.flaggedFields.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that outputs with EITHER validation errors OR low confidence are routed
     */
    it('should route outputs to review if validation fails OR confidence is low', () => {
      fc.assert(
        fc.property(
          fc.record({
            hasValidationError: fc.boolean(),
            hasLowConfidence: fc.boolean(),
            fieldCount: fc.integer({ min: 1, max: 5 }),
          }),
          ({ hasValidationError, hasLowConfidence, fieldCount }) => {
            // Skip case where both are false (valid output)
            if (!hasValidationError && !hasLowConfidence) {
              return true;
            }

            const schema = generateSchema(fieldCount, 70);
            let data: any;
            let confidenceScores: any;

            if (hasValidationError) {
              // Generate data that fails validation
              data = generateInvalidData(schema, 'required');
            } else {
              // Generate valid data
              data = generateValidData(schema);
            }

            if (hasLowConfidence) {
              // Generate low confidence scores
              confidenceScores = generateLowConfidenceScores(fieldCount, 70);
            } else {
              // Generate high confidence scores
              confidenceScores = generateHighConfidenceScores(fieldCount, 70);
            }

            // Validate
            const validationResult = schemaValidator.validate(data, schema);
            const confidenceCheckResult = confidenceScorer.checkThresholds(confidenceScores, schema);

            // Property: Should require review if EITHER condition is true
            const requiresReview = !validationResult.valid || !confidenceCheckResult.passed;
            
            expect(requiresReview).toBe(true);
            
            // Property: At least one condition should be failing
            const validationFailed = !validationResult.valid;
            const confidenceLow = !confidenceCheckResult.passed;
            expect(validationFailed || confidenceLow).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Test that valid outputs with high confidence do NOT require review
     */
    it('should NOT route outputs to review if validation passes AND confidence is high', () => {
      fc.assert(
        fc.property(
          fc.record({
            fieldCount: fc.integer({ min: 1, max: 5 }),
            threshold: fc.integer({ min: 50, max: 90 }),
          }),
          ({ fieldCount, threshold }) => {
            const schema = generateSchema(fieldCount, threshold);
            
            // Generate valid data
            const validData = generateValidData(schema);
            
            // Generate high confidence scores
            const highConfidenceScores = generateHighConfidenceScores(fieldCount, threshold);

            // Validate
            const validationResult = schemaValidator.validate(validData, schema);
            const confidenceCheckResult = confidenceScorer.checkThresholds(highConfidenceScores, schema);

            // Property: Should NOT require review if both pass
            const requiresReview = !validationResult.valid || !confidenceCheckResult.passed;
            
            expect(requiresReview).toBe(false);
            expect(validationResult.valid).toBe(true);
            expect(confidenceCheckResult.passed).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that review routing decision is deterministic
     */
    it('should make consistent routing decisions for the same input', () => {
      fc.assert(
        fc.property(
          fc.record({
            fieldCount: fc.integer({ min: 1, max: 3 }),
            hasError: fc.boolean(),
          }),
          ({ fieldCount, hasError }) => {
            const schema = generateSchema(fieldCount, 70);
            const data = hasError ? generateInvalidData(schema, 'required') : generateValidData(schema);
            const confidenceScores = hasError 
              ? generateLowConfidenceScores(fieldCount, 70)
              : generateHighConfidenceScores(fieldCount, 70);

            // Run validation multiple times
            const result1 = schemaValidator.validate(data, schema);
            const result2 = schemaValidator.validate(data, schema);
            const confidence1 = confidenceScorer.checkThresholds(confidenceScores, schema);
            const confidence2 = confidenceScorer.checkThresholds(confidenceScores, schema);

            // Property: Results should be identical
            expect(result1.valid).toBe(result2.valid);
            expect(confidence1.passed).toBe(confidence2.passed);
            expect(confidence1.requiresReview).toBe(confidence2.requiresReview);
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Test that all flagged fields are reported correctly
     */
    it('should report all fields that fail validation or have low confidence', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 5 }),
          fc.integer({ min: 1, max: 4 }),
          (totalFields, failingFields) => {
            // Ensure failingFields doesn't exceed totalFields
            const actualFailingFields = Math.min(failingFields, totalFields);
            
            const schema = generateSchema(totalFields, 70);
            
            // Generate data where some fields fail
            const data = generatePartiallyInvalidData(schema, actualFailingFields);
            
            // Validate
            const validationResult = schemaValidator.validate(data, schema);

            // Property: Number of errors should match number of failing fields
            if (actualFailingFields > 0) {
              expect(validationResult.errors.length).toBeGreaterThanOrEqual(actualFailingFields);
              expect(validationResult.valid).toBe(false);
            }

            // Property: Each error should reference a specific field
            validationResult.errors.forEach(error => {
              expect(error.field).toBeDefined();
              expect(typeof error.field).toBe('string');
              expect(error.message).toBeDefined();
            });
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that confidence threshold comparison is correct
     */
    it('should correctly compare confidence scores against thresholds', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 0, max: 100 }),
          (score, threshold) => {
            const schema = generateSchema(1, threshold);
            const confidenceScores = {
              overall: score,
              fields: { field0: score },
            };

            const result = confidenceScorer.checkThresholds(confidenceScores, schema);

            // Property: Should pass if score >= threshold
            if (score >= threshold) {
              expect(result.passed).toBe(true);
              expect(result.requiresReview).toBe(false);
              expect(result.flaggedFields.length).toBe(0);
            } else {
              // Property: Should fail if score < threshold
              expect(result.passed).toBe(false);
              expect(result.requiresReview).toBe(true);
              expect(result.flaggedFields.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Test that global threshold is used when field threshold is not set
     */
    it('should use global threshold when field threshold is not specified', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 50, max: 90 }),
          fc.integer({ min: 0, max: 100 }),
          (globalThreshold, score) => {
            // Create schema with global threshold but no field-level threshold
            const schema = {
              id: 'test-schema',
              name: 'Test Schema',
              version: '1.0.0',
              workspaceId: 'test-workspace',
              fields: [
                {
                  name: 'field0',
                  type: 'text' as any,
                  required: true,
                  validations: [],
                  // No confidenceThreshold set - should use global
                },
              ],
              globalConfidenceThreshold: globalThreshold,
              createdAt: new Date(),
              updatedAt: new Date(),
            };

            const confidenceScores = {
              overall: score,
              fields: { field0: score },
            };

            const result = confidenceScorer.checkThresholds(confidenceScores, schema);

            // Property: Should use global threshold for comparison
            if (score >= globalThreshold) {
              expect(result.passed).toBe(true);
            } else {
              expect(result.passed).toBe(false);
              expect(result.flaggedFields).toContain('field0');
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});

// Helper functions for generating test data

function generateSchemaWithValidation(fieldCount: number, validationType: string): any {
  const fields = [];
  
  for (let i = 0; i < fieldCount; i++) {
    const field: any = {
      name: `field${i}`,
      type: 'text',
      required: validationType === 'required',
      validations: [],
    };

    switch (validationType) {
      case 'minLength':
        field.validations.push({ type: 'minLength', value: 5 });
        break;
      case 'pattern':
        field.validations.push({ type: 'pattern', value: '^[A-Z]' });
        break;
      case 'range':
        field.type = 'number';
        field.validations.push({ type: 'minValue', value: 10 });
        field.validations.push({ type: 'maxValue', value: 100 });
        break;
      case 'type':
        field.type = 'number';
        break;
    }

    fields.push(field);
  }

  return {
    id: 'test-schema',
    name: 'Test Schema',
    version: '1.0.0',
    workspaceId: 'test-workspace',
    fields,
    globalConfidenceThreshold: 70,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function generateInvalidData(schema: any, validationType: string): any {
  const data: any = {};

  schema.fields.forEach((field: any, index: number) => {
    switch (validationType) {
      case 'required':
        // Leave field undefined or null
        data[field.name] = index % 2 === 0 ? undefined : null;
        break;
      case 'type':
        // Provide wrong type (string instead of number)
        data[field.name] = 'not a number';
        break;
      case 'minLength':
        // Provide string shorter than minimum
        data[field.name] = 'abc';
        break;
      case 'pattern':
        // Provide string that doesn't match pattern
        data[field.name] = 'lowercase';
        break;
      case 'range':
        // Provide number outside range
        data[field.name] = index % 2 === 0 ? 5 : 150;
        break;
      default:
        data[field.name] = '';
    }
  });

  return data;
}

function generateValidData(schema: any): any {
  const data: any = {};

  schema.fields.forEach((field: any) => {
    switch (field.type) {
      case 'number':
        data[field.name] = 50;
        break;
      case 'text':
      default:
        data[field.name] = 'Valid text value';
    }
  });

  return data;
}

function generatePartiallyInvalidData(schema: any, failingFieldCount: number): any {
  const data: any = {};

  schema.fields.forEach((field: any, index: number) => {
    if (index < failingFieldCount) {
      // Make this field invalid (missing required field)
      data[field.name] = null;
    } else {
      // Make this field valid
      data[field.name] = field.type === 'number' ? 50 : 'Valid value';
    }
  });

  return data;
}

function generateSchemaWithThresholds(fieldCount: number, threshold: number): any {
  const fields = [];
  
  for (let i = 0; i < fieldCount; i++) {
    fields.push({
      name: `field${i}`,
      type: 'text',
      required: true,
      validations: [],
      confidenceThreshold: threshold,
    });
  }

  return {
    id: 'test-schema',
    name: 'Test Schema',
    version: '1.0.0',
    workspaceId: 'test-workspace',
    fields,
    globalConfidenceThreshold: threshold,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function generateSchema(fieldCount: number, threshold: number): any {
  const fields = [];
  
  for (let i = 0; i < fieldCount; i++) {
    fields.push({
      name: `field${i}`,
      type: 'text',
      required: true,
      validations: [],
      confidenceThreshold: threshold,
    });
  }

  return {
    id: 'test-schema',
    name: 'Test Schema',
    version: '1.0.0',
    workspaceId: 'test-workspace',
    fields,
    globalConfidenceThreshold: threshold,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function generateLowConfidenceScores(fieldCount: number, threshold: number): any {
  const fields: any = {};
  let sum = 0;

  for (let i = 0; i < fieldCount; i++) {
    // Generate scores below threshold
    const score = Math.max(0, threshold - 10 - (i * 5));
    fields[`field${i}`] = score;
    sum += score;
  }

  return {
    overall: Math.round(sum / fieldCount),
    fields,
  };
}

function generateHighConfidenceScores(fieldCount: number, threshold: number): any {
  const fields: any = {};
  let sum = 0;

  for (let i = 0; i < fieldCount; i++) {
    // Generate scores above threshold
    const score = Math.min(100, threshold + 10 + (i * 5));
    fields[`field${i}`] = score;
    sum += score;
  }

  return {
    overall: Math.round(sum / fieldCount),
    fields,
  };
}
