import * as fc from 'fast-check';
import { ConfidenceScorer, ConfidenceScores } from './confidence-scorer';

/**
 * Property 7: Confidence Score Generation
 * 
 * **Validates: Requirements 4.1**
 * 
 * For any AI extraction result, the Platform SHALL generate confidence scores 
 * in the range 0-100 for each extracted field.
 */
describe('ConfidenceScorer - Property-Based Tests', () => {
  let scorer: ConfidenceScorer;

  beforeEach(() => {
    scorer = new ConfidenceScorer();
  });

  describe('Property 7: Confidence Score Generation', () => {
    /**
     * Test that confidence scores are always in the valid range 0-100
     */
    it('should generate confidence scores in range 0-100 for all fields', () => {
      fc.assert(
        fc.property(
          // Generate arbitrary AI responses with confidence data
          fc.record({
            confidenceFormat: fc.constantFrom('object', 'fields-array', 'embedded', 'inferred'),
            fieldCount: fc.integer({ min: 1, max: 10 }),
            confidenceRange: fc.constantFrom('0-1', '0-100', 'mixed', 'out-of-bounds'),
          }),
          ({ confidenceFormat, fieldCount, confidenceRange }) => {
            // Generate field names
            const fieldNames = Array.from({ length: fieldCount }, (_, i) => `field${i}`);
            
            // Generate AI response and extracted data based on format
            const { aiResponse, extractedData } = generateAIResponseWithConfidence(
              fieldNames,
              confidenceFormat,
              confidenceRange
            );

            // Calculate confidence scores
            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: All field scores must be in range 0-100
            Object.entries(result.fields).forEach(([fieldName, score]) => {
              expect(score).toBeGreaterThanOrEqual(0);
              expect(score).toBeLessThanOrEqual(100);
              expect(Number.isInteger(score)).toBe(true);
            });

            // Property: Overall score must be in range 0-100
            expect(result.overall).toBeGreaterThanOrEqual(0);
            expect(result.overall).toBeLessThanOrEqual(100);
            expect(Number.isInteger(result.overall)).toBe(true);

            // Property: All extracted fields should have confidence scores
            fieldNames.forEach(fieldName => {
              expect(result.fields).toHaveProperty(fieldName);
              expect(typeof result.fields[fieldName]).toBe('number');
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Test that confidence scores are generated for all extracted fields
     */
    it('should generate confidence scores for every extracted field', () => {
      fc.assert(
        fc.property(
          fc.record({
            fieldCount: fc.integer({ min: 1, max: 15 }),
            hasExplicitConfidence: fc.boolean(),
          }),
          ({ fieldCount, hasExplicitConfidence }) => {
            const fieldNames = Array.from({ length: fieldCount }, (_, i) => `field_${i}`);
            
            let aiResponse: any = {};
            const extractedData: any = {};

            // Generate extracted data
            fieldNames.forEach((name, index) => {
              extractedData[name] = `value_${index}`;
            });

            // Optionally add explicit confidence
            if (hasExplicitConfidence) {
              aiResponse.confidence = {};
              fieldNames.forEach((name, index) => {
                aiResponse.confidence[name] = 50 + index * 3; // Varying scores
              });
            }

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Every extracted field must have a confidence score
            fieldNames.forEach(fieldName => {
              expect(result.fields).toHaveProperty(fieldName);
              expect(typeof result.fields[fieldName]).toBe('number');
              expect(result.fields[fieldName]).toBeGreaterThanOrEqual(0);
              expect(result.fields[fieldName]).toBeLessThanOrEqual(100);
            });

            // Property: Number of field scores equals number of extracted fields
            expect(Object.keys(result.fields).length).toBe(fieldCount);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that confidence scores are normalized from various input ranges
     */
    it('should normalize confidence scores from any input range to 0-100', () => {
      fc.assert(
        fc.property(
          fc.record({
            scoreFormat: fc.constantFrom('0-1', '0-100', 'negative', 'over-100'),
            fieldCount: fc.integer({ min: 1, max: 5 }),
          }),
          ({ scoreFormat, fieldCount }) => {
            const fieldNames = Array.from({ length: fieldCount }, (_, i) => `field${i}`);
            const aiResponse: any = { confidence: {} };
            const extractedData: any = {};

            fieldNames.forEach((name, index) => {
              extractedData[name] = `value${index}`;
              
              // Generate confidence in different ranges
              switch (scoreFormat) {
                case '0-1':
                  aiResponse.confidence[name] = 0.5 + (index * 0.1);
                  break;
                case '0-100':
                  aiResponse.confidence[name] = 50 + (index * 5);
                  break;
                case 'negative':
                  aiResponse.confidence[name] = -10 - index;
                  break;
                case 'over-100':
                  aiResponse.confidence[name] = 150 + (index * 10);
                  break;
              }
            });

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: All scores must be normalized to 0-100 range
            Object.values(result.fields).forEach(score => {
              expect(score).toBeGreaterThanOrEqual(0);
              expect(score).toBeLessThanOrEqual(100);
            });

            // Property: Scores from 0-1 range should be converted to 0-100
            if (scoreFormat === '0-1') {
              Object.values(result.fields).forEach(score => {
                expect(score).toBeGreaterThanOrEqual(50);
                expect(score).toBeLessThanOrEqual(100);
              });
            }

            // Property: Negative scores should be clamped to 0
            if (scoreFormat === 'negative') {
              Object.values(result.fields).forEach(score => {
                expect(score).toBe(0);
              });
            }

            // Property: Scores over 100 should be clamped to 100
            if (scoreFormat === 'over-100') {
              Object.values(result.fields).forEach(score => {
                expect(score).toBe(100);
              });
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that overall confidence is calculated correctly from field scores
     */
    it('should calculate overall confidence as average of field scores', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.integer({ min: 2, max: 100 }), // Start from 2 to avoid 0-1 range confusion
            { minLength: 1, maxLength: 10 }
          ),
          (fieldScores) => {
            const fieldNames = fieldScores.map((_, i) => `field${i}`);
            const aiResponse: any = { confidence: {} };
            const extractedData: any = {};

            fieldNames.forEach((name, index) => {
              extractedData[name] = `value${index}`;
              aiResponse.confidence[name] = fieldScores[index];
            });

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Overall score should be the average of field scores
            const expectedAverage = Math.round(
              fieldScores.reduce((sum, score) => sum + score, 0) / fieldScores.length
            );
            expect(result.overall).toBe(expectedAverage);

            // Property: Overall score must be in valid range
            expect(result.overall).toBeGreaterThanOrEqual(0);
            expect(result.overall).toBeLessThanOrEqual(100);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Test that confidence scores are inferred for fields without explicit scores
     */
    it('should infer confidence scores based on data characteristics', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            'non-empty-value',
            'empty-string',
            'null-value',
            'undefined-value'
          ),
          (dataType) => {
            const aiResponse = {}; // No explicit confidence
            let extractedData: any = {};

            switch (dataType) {
              case 'non-empty-value':
                extractedData = { field: 'some value' };
                break;
              case 'empty-string':
                extractedData = { field: '' };
                break;
              case 'null-value':
                extractedData = { field: null };
                break;
              case 'undefined-value':
                extractedData = { field: undefined };
                break;
            }

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Inferred scores must be in valid range
            expect(result.fields.field).toBeGreaterThanOrEqual(0);
            expect(result.fields.field).toBeLessThanOrEqual(100);

            // Property: Null/undefined should infer 0 confidence
            if (dataType === 'null-value' || dataType === 'undefined-value') {
              expect(result.fields.field).toBe(0);
            }

            // Property: Empty string should infer low confidence (30)
            if (dataType === 'empty-string') {
              expect(result.fields.field).toBe(30);
            }

            // Property: Non-empty value should infer moderate confidence (70)
            if (dataType === 'non-empty-value') {
              expect(result.fields.field).toBe(70);
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that confidence scores handle various AI response formats
     */
    it('should extract confidence from various AI response formats', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            'confidence-object',
            'fields-array',
            'embedded-in-data',
            'no-confidence'
          ),
          fc.integer({ min: 1, max: 5 }),
          (format, fieldCount) => {
            const fieldNames = Array.from({ length: fieldCount }, (_, i) => `field${i}`);
            const { aiResponse, extractedData } = generateResponseByFormat(format, fieldNames);

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Confidence scores must be generated regardless of format
            expect(Object.keys(result.fields).length).toBeGreaterThan(0);

            // Property: All scores must be in valid range
            Object.values(result.fields).forEach(score => {
              expect(score).toBeGreaterThanOrEqual(0);
              expect(score).toBeLessThanOrEqual(100);
            });

            // Property: Overall score must be calculated
            expect(result.overall).toBeGreaterThanOrEqual(0);
            expect(result.overall).toBeLessThanOrEqual(100);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test that metadata is preserved when present
     */
    it('should preserve metadata from AI response', () => {
      fc.assert(
        fc.property(
          fc.record({
            hasModel: fc.boolean(),
            hasProcessingTime: fc.boolean(),
            hasTokensUsed: fc.boolean(),
          }),
          ({ hasModel, hasProcessingTime, hasTokensUsed }) => {
            const aiResponse: any = {
              confidence: { field1: 85 },
            };
            const extractedData = { field1: 'value' };

            if (hasModel) {
              aiResponse.model = 'claude-3-sonnet';
            }
            if (hasProcessingTime) {
              aiResponse.processingTime = 1234;
            }
            if (hasTokensUsed) {
              aiResponse.tokensUsed = 567;
            }

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Metadata should be preserved when present
            if (hasModel || hasProcessingTime || hasTokensUsed) {
              expect(result.metadata).toBeDefined();
              
              if (hasModel) {
                expect(result.metadata?.model).toBe('claude-3-sonnet');
              }
              if (hasProcessingTime) {
                expect(result.metadata?.processingTime).toBe(1234);
              }
              if (hasTokensUsed) {
                expect(result.metadata?.tokensUsed).toBe(567);
              }
            }

            // Property: Scores must still be in valid range
            expect(result.overall).toBeGreaterThanOrEqual(0);
            expect(result.overall).toBeLessThanOrEqual(100);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Test edge case: empty data
     */
    it('should handle empty extracted data gracefully', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('empty-object', 'empty-confidence', 'both-empty'),
          (emptyCase) => {
            let aiResponse: any = {};
            let extractedData: any = {};

            switch (emptyCase) {
              case 'empty-object':
                extractedData = {};
                aiResponse = { confidence: { field1: 85 } };
                break;
              case 'empty-confidence':
                extractedData = { field1: 'value' };
                aiResponse = {};
                break;
              case 'both-empty':
                extractedData = {};
                aiResponse = {};
                break;
            }

            const result = scorer.calculateConfidence(aiResponse, extractedData);

            // Property: Should not throw error
            expect(result).toBeDefined();
            expect(result.fields).toBeDefined();
            expect(result.overall).toBeDefined();

            // Property: Scores must be in valid range
            expect(result.overall).toBeGreaterThanOrEqual(0);
            expect(result.overall).toBeLessThanOrEqual(100);

            // Property: Empty data should result in 0 overall score
            if (emptyCase === 'both-empty') {
              expect(result.overall).toBe(0);
              expect(Object.keys(result.fields).length).toBe(0);
            }
          }
        ),
        { numRuns: 30 }
      );
    });
  });
});

// Helper functions for generating test data

function generateAIResponseWithConfidence(
  fieldNames: string[],
  format: string,
  confidenceRange: string
): { aiResponse: any; extractedData: any } {
  const aiResponse: any = {};
  const extractedData: any = {};

  // Generate extracted data
  fieldNames.forEach((name, index) => {
    extractedData[name] = `value_${index}`;
  });

  // Generate confidence based on format
  switch (format) {
    case 'object':
      aiResponse.confidence = {};
      fieldNames.forEach((name, index) => {
        aiResponse.confidence[name] = generateConfidenceValue(index, confidenceRange);
      });
      break;

    case 'fields-array':
      aiResponse.fields = fieldNames.map((name, index) => ({
        name,
        value: `value_${index}`,
        confidence: generateConfidenceValue(index, confidenceRange),
      }));
      break;

    case 'embedded':
      // Confidence embedded in extracted data
      fieldNames.forEach((name, index) => {
        extractedData[name] = {
          value: `value_${index}`,
          confidence: generateConfidenceValue(index, confidenceRange),
        };
      });
      break;

    case 'inferred':
      // No explicit confidence - will be inferred
      break;
  }

  return { aiResponse, extractedData };
}

function generateConfidenceValue(index: number, range: string): number {
  switch (range) {
    case '0-1':
      return 0.5 + (index * 0.05);
    case '0-100':
      return 50 + (index * 5);
    case 'mixed':
      return index % 2 === 0 ? 0.8 : 80;
    case 'out-of-bounds':
      return index % 3 === 0 ? -10 : index % 3 === 1 ? 150 : 50;
    default:
      return 70;
  }
}

function generateResponseByFormat(
  format: string,
  fieldNames: string[]
): { aiResponse: any; extractedData: any } {
  const extractedData: any = {};
  let aiResponse: any = {};

  fieldNames.forEach((name, index) => {
    extractedData[name] = `value_${index}`;
  });

  switch (format) {
    case 'confidence-object':
      aiResponse.confidence = {};
      fieldNames.forEach((name, index) => {
        aiResponse.confidence[name] = 70 + index * 5;
      });
      break;

    case 'fields-array':
      aiResponse.fields = fieldNames.map((name, index) => ({
        name,
        value: `value_${index}`,
        confidence: 0.7 + index * 0.05,
      }));
      break;

    case 'embedded-in-data':
      fieldNames.forEach((name, index) => {
        extractedData[name] = {
          value: `value_${index}`,
          confidence: 75 + index * 3,
        };
      });
      break;

    case 'no-confidence':
      // No confidence data - will be inferred
      aiResponse = {};
      break;
  }

  return { aiResponse, extractedData };
}
