import { ConfidenceScorer, ConfidenceScores, ConfidenceCheckResult, Schema } from './confidence-scorer';
import { SchemaFieldType } from './schema.service';

describe('ConfidenceScorer', () => {
  let scorer: ConfidenceScorer;

  beforeEach(() => {
    scorer = new ConfidenceScorer();
  });

  describe('calculateConfidence', () => {
    it('should calculate confidence from AI response with confidence object', () => {
      const aiResponse = {
        confidence: {
          name: 85,
          email: 92,
          phone: 78,
        },
      };
      const extractedData = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '555-1234',
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.overall).toBe(85); // (85 + 92 + 78) / 3 = 85
      expect(result.fields).toEqual({
        name: 85,
        email: 92,
        phone: 78,
      });
    });

    it('should calculate confidence from AI response with fields array', () => {
      const aiResponse = {
        fields: [
          { name: 'name', value: 'John Doe', confidence: 0.85 },
          { name: 'email', value: 'john@example.com', confidence: 0.92 },
        ],
      };
      const extractedData = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.overall).toBe(89); // (85 + 92) / 2 = 88.5 -> 89
      expect(result.fields).toEqual({
        name: 85,
        email: 92,
      });
    });

    it('should normalize confidence scores from 0-1 range to 0-100', () => {
      const aiResponse = {
        confidence: {
          name: 0.85,
          email: 0.92,
        },
      };
      const extractedData = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.fields.name).toBe(85);
      expect(result.fields.email).toBe(92);
    });

    it('should infer confidence for fields without explicit scores', () => {
      const aiResponse = {};
      const extractedData = {
        name: 'John Doe',
        email: '',
        phone: null,
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.fields.name).toBe(70); // Non-empty value
      expect(result.fields.email).toBe(30); // Empty string
      expect(result.fields.phone).toBe(0); // Null value
    });

    it('should extract metadata from AI response', () => {
      const aiResponse = {
        confidence: { name: 85 },
        model: 'claude-3-sonnet',
        processingTime: 1234,
        tokensUsed: 567,
      };
      const extractedData = { name: 'John Doe' };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.metadata).toEqual({
        model: 'claude-3-sonnet',
        processingTime: 1234,
        tokensUsed: 567,
      });
    });

    it('should handle empty extracted data', () => {
      const aiResponse = {};
      const extractedData = {};

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.overall).toBe(0);
      expect(result.fields).toEqual({});
    });

    it('should clamp confidence scores to 0-100 range', () => {
      const aiResponse = {
        confidence: {
          field1: -10,
          field2: 150,
          field3: 50,
        },
      };
      const extractedData = {
        field1: 'value1',
        field2: 'value2',
        field3: 'value3',
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.fields.field1).toBe(0);
      expect(result.fields.field2).toBe(100);
      expect(result.fields.field3).toBe(50);
    });

    it('should handle embedded confidence in extracted data', () => {
      const aiResponse = {};
      const extractedData = {
        name: { value: 'John Doe', confidence: 85 },
        email: { value: 'john@example.com', confidence: 92 },
      };

      const result = scorer.calculateConfidence(aiResponse, extractedData);

      expect(result.fields.name).toBe(85);
      expect(result.fields.email).toBe(92);
    });
  });

  describe('checkThresholds', () => {
    const createSchema = (
      globalThreshold?: number,
      fieldThresholds?: Record<string, number>
    ): Schema => ({
      id: 'schema-1',
      name: 'Test Schema',
      version: '1.0.0',
      workspaceId: 'workspace-1',
      globalConfidenceThreshold: globalThreshold,
      fields: [
        {
          name: 'name',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
          confidenceThreshold: fieldThresholds?.name,
        },
        {
          name: 'email',
          type: SchemaFieldType.EMAIL,
          required: true,
          validations: [],
          confidenceThreshold: fieldThresholds?.email,
        },
        {
          name: 'phone',
          type: SchemaFieldType.PHONE,
          required: false,
          validations: [],
          confidenceThreshold: fieldThresholds?.phone,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    it('should pass when all field scores meet field-specific thresholds', () => {
      const scores: ConfidenceScores = {
        overall: 85,
        fields: {
          name: 90,
          email: 85,
          phone: 80,
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
        email: 80,
        phone: 70,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(true);
      expect(result.requiresReview).toBe(false);
      expect(result.flaggedFields).toEqual([]);
    });

    it('should flag fields below field-specific thresholds', () => {
      const scores: ConfidenceScores = {
        overall: 75,
        fields: {
          name: 85,
          email: 70,
          phone: 60,
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
        email: 80,
        phone: 70,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toContain('email');
      expect(result.flaggedFields).toContain('phone');
      expect(result.flaggedFields).not.toContain('name');
      expect(result.reason).toContain("Field 'email' confidence 70 is below threshold 80");
      expect(result.reason).toContain("Field 'phone' confidence 60 is below threshold 70");
    });

    it('should use global threshold when field-specific threshold not set', () => {
      const scores: ConfidenceScores = {
        overall: 75,
        fields: {
          name: 85,
          email: 70,
          phone: 80,
        },
      };
      const schema = createSchema(80); // Global threshold 80

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toContain('email');
      expect(result.flaggedFields).not.toContain('name');
      expect(result.flaggedFields).not.toContain('phone');
    });

    it('should prioritize field-specific threshold over global threshold', () => {
      const scores: ConfidenceScores = {
        overall: 85,
        fields: {
          name: 75,
          email: 85,
        },
      };
      const schema = createSchema(70, {
        name: 80, // Field-specific threshold higher than global
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toContain('name');
      expect(result.flaggedFields).not.toContain('email');
    });

    it('should check overall score against global threshold when no field issues', () => {
      const scores: ConfidenceScores = {
        overall: 65,
        fields: {
          name: 85,
          email: 90,
        },
      };
      const schema = createSchema(70);

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toEqual([]);
      expect(result.reason).toContain('Overall confidence 65 is below global threshold 70');
    });

    it('should pass when no thresholds are defined', () => {
      const scores: ConfidenceScores = {
        overall: 50,
        fields: {
          name: 40,
          email: 60,
        },
      };
      const schema = createSchema(); // No thresholds

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(true);
      expect(result.requiresReview).toBe(false);
      expect(result.flaggedFields).toEqual([]);
    });

    it('should skip fields not present in scores', () => {
      const scores: ConfidenceScores = {
        overall: 85,
        fields: {
          name: 85,
          // email missing
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
        email: 80,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(true);
      expect(result.requiresReview).toBe(false);
      expect(result.flaggedFields).toEqual([]);
    });

    it('should handle edge case where score exactly meets threshold', () => {
      const scores: ConfidenceScores = {
        overall: 80,
        fields: {
          name: 80,
          email: 80,
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
        email: 80,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(true);
      expect(result.requiresReview).toBe(false);
      expect(result.flaggedFields).toEqual([]);
    });

    it('should flag field when score is one point below threshold', () => {
      const scores: ConfidenceScores = {
        overall: 80,
        fields: {
          name: 79,
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toContain('name');
    });

    it('should handle multiple flagged fields with combined reason', () => {
      const scores: ConfidenceScores = {
        overall: 70,
        fields: {
          name: 70,
          email: 65,
          phone: 60,
        },
      };
      const schema = createSchema(undefined, {
        name: 80,
        email: 80,
        phone: 80,
      });

      const result = scorer.checkThresholds(scores, schema);

      expect(result.passed).toBe(false);
      expect(result.requiresReview).toBe(true);
      expect(result.flaggedFields).toHaveLength(3);
      expect(result.reason).toContain('name');
      expect(result.reason).toContain('email');
      expect(result.reason).toContain('phone');
    });
  });

  describe('integration scenarios', () => {
    it('should handle complete workflow: calculate and check thresholds', () => {
      const aiResponse = {
        confidence: {
          invoiceNumber: 95,
          amount: 88,
          date: 72,
          vendor: 65,
        },
        model: 'claude-3-sonnet',
      };
      const extractedData = {
        invoiceNumber: 'INV-001',
        amount: 1234.56,
        date: '2024-01-15',
        vendor: 'Acme Corp',
      };
      const schema: Schema = {
        id: 'schema-1',
        name: 'Invoice Schema',
        version: '1.0.0',
        workspaceId: 'workspace-1',
        globalConfidenceThreshold: 70,
        fields: [
          {
            name: 'invoiceNumber',
            type: SchemaFieldType.TEXT,
            required: true,
            validations: [],
            confidenceThreshold: 90,
          },
          {
            name: 'amount',
            type: SchemaFieldType.CURRENCY,
            required: true,
            validations: [],
            confidenceThreshold: 85,
          },
          {
            name: 'date',
            type: SchemaFieldType.DATE,
            required: true,
            validations: [],
          },
          {
            name: 'vendor',
            type: SchemaFieldType.TEXT,
            required: false,
            validations: [],
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, schema);

      expect(scores.overall).toBe(80); // (95 + 88 + 72 + 65) / 4
      expect(checkResult.passed).toBe(false);
      expect(checkResult.requiresReview).toBe(true);
      expect(checkResult.flaggedFields).toContain('vendor'); // 65 < 70 (global)
      expect(checkResult.flaggedFields).not.toContain('invoiceNumber'); // 95 >= 90
      expect(checkResult.flaggedFields).not.toContain('amount'); // 88 >= 85
      expect(checkResult.flaggedFields).not.toContain('date'); // 72 >= 70 (global)
    });
  });
});
