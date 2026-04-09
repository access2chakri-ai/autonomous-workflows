import { ConfidenceScorer, Schema } from './confidence-scorer';
import { SchemaFieldType } from './schema.service';

describe('ConfidenceScorer Integration Tests', () => {
  let scorer: ConfidenceScorer;

  beforeEach(() => {
    scorer = new ConfidenceScorer();
  });

  describe('Invoice Processing Workflow', () => {
    const invoiceSchema: Schema = {
      id: 'invoice-schema',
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
          confidenceThreshold: 90, // High threshold for critical field
        },
        {
          name: 'amount',
          type: SchemaFieldType.CURRENCY,
          required: true,
          validations: [],
          confidenceThreshold: 90, // High threshold for financial data
        },
        {
          name: 'date',
          type: SchemaFieldType.DATE,
          required: true,
          validations: [],
          confidenceThreshold: 80,
        },
        {
          name: 'vendor',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
          // Uses global threshold (70)
        },
        {
          name: 'description',
          type: SchemaFieldType.TEXT,
          required: false,
          validations: [],
          confidenceThreshold: 50, // Lower threshold for optional field
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should approve high-confidence invoice extraction', () => {
      // Simulate AI extraction with high confidence
      const aiResponse = {
        confidence: {
          invoiceNumber: 98,
          amount: 95,
          date: 92,
          vendor: 88,
          description: 85,
        },
        model: 'claude-3-sonnet',
        processingTime: 1234,
        tokensUsed: 456,
      };

      const extractedData = {
        invoiceNumber: 'INV-2024-001',
        amount: 1234.56,
        date: '2024-01-15',
        vendor: 'Acme Corporation',
        description: 'Office supplies',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, invoiceSchema);

      expect(scores.overall).toBe(92); // High overall confidence
      expect(checkResult.passed).toBe(true);
      expect(checkResult.requiresReview).toBe(false);
      expect(checkResult.flaggedFields).toEqual([]);
    });

    it('should flag invoice with low confidence amount for review', () => {
      // Simulate AI extraction with uncertain amount
      const aiResponse = {
        confidence: {
          invoiceNumber: 95,
          amount: 65, // Below threshold of 90
          date: 88,
          vendor: 82,
          description: 70,
        },
        model: 'claude-3-sonnet',
      };

      const extractedData = {
        invoiceNumber: 'INV-2024-002',
        amount: 5678.90,
        date: '2024-01-16',
        vendor: 'Beta Industries',
        description: 'Consulting services',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, invoiceSchema);

      expect(scores.overall).toBe(80);
      expect(checkResult.passed).toBe(false);
      expect(checkResult.requiresReview).toBe(true);
      expect(checkResult.flaggedFields).toContain('amount');
      expect(checkResult.reason).toContain('amount');
    });

    it('should flag invoice with missing optional field but low confidence', () => {
      // Simulate AI extraction where description has very low confidence
      const aiResponse = {
        confidence: {
          invoiceNumber: 92,
          amount: 91,
          date: 85,
          vendor: 75,
          description: 30, // Below threshold of 50
        },
        model: 'claude-3-sonnet',
      };

      const extractedData = {
        invoiceNumber: 'INV-2024-003',
        amount: 999.99,
        date: '2024-01-17',
        vendor: 'Gamma LLC',
        description: '', // Empty description
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, invoiceSchema);

      expect(checkResult.passed).toBe(false);
      expect(checkResult.requiresReview).toBe(true);
      expect(checkResult.flaggedFields).toContain('description');
    });
  });

  describe('Customer Onboarding Workflow', () => {
    const customerSchema: Schema = {
      id: 'customer-schema',
      name: 'Customer Onboarding Schema',
      version: '1.0.0',
      workspaceId: 'workspace-1',
      globalConfidenceThreshold: 75,
      fields: [
        {
          name: 'fullName',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
          confidenceThreshold: 85,
        },
        {
          name: 'email',
          type: SchemaFieldType.EMAIL,
          required: true,
          validations: [],
          confidenceThreshold: 90,
        },
        {
          name: 'phone',
          type: SchemaFieldType.PHONE,
          required: true,
          validations: [],
          confidenceThreshold: 80,
        },
        {
          name: 'company',
          type: SchemaFieldType.TEXT,
          required: false,
          validations: [],
          // Uses global threshold (75)
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should approve complete customer data with high confidence', () => {
      const aiResponse = {
        confidence: {
          fullName: 95,
          email: 98,
          phone: 92,
          company: 88,
        },
        model: 'claude-3-haiku',
      };

      const extractedData = {
        fullName: 'Jane Smith',
        email: 'jane.smith@example.com',
        phone: '+1-555-0123',
        company: 'Tech Innovations Inc',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, customerSchema);

      expect(scores.overall).toBe(93);
      expect(checkResult.passed).toBe(true);
      expect(checkResult.requiresReview).toBe(false);
    });

    it('should flag customer with uncertain email for review', () => {
      const aiResponse = {
        confidence: {
          fullName: 90,
          email: 70, // Below threshold of 90
          phone: 85,
          company: 80,
        },
      };

      const extractedData = {
        fullName: 'John Doe',
        email: 'john.doe@maybe.com',
        phone: '+1-555-9876',
        company: 'Startup Co',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, customerSchema);

      expect(checkResult.passed).toBe(false);
      expect(checkResult.requiresReview).toBe(true);
      expect(checkResult.flaggedFields).toContain('email');
    });
  });

  describe('Document Processing with Mixed Confidence', () => {
    const documentSchema: Schema = {
      id: 'document-schema',
      name: 'Document Metadata Schema',
      version: '1.0.0',
      workspaceId: 'workspace-1',
      globalConfidenceThreshold: 60, // Lower global threshold
      fields: [
        {
          name: 'title',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
          confidenceThreshold: 70,
        },
        {
          name: 'author',
          type: SchemaFieldType.TEXT,
          required: false,
          validations: [],
          // Uses global threshold (60)
        },
        {
          name: 'date',
          type: SchemaFieldType.DATE,
          required: false,
          validations: [],
          // Uses global threshold (60)
        },
        {
          name: 'category',
          type: SchemaFieldType.ENUM,
          required: true,
          validations: [],
          confidenceThreshold: 80,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should handle mixed confidence levels appropriately', () => {
      const aiResponse = {
        confidence: {
          title: 85, // Above threshold
          author: 55, // Below global threshold
          date: 65, // Above global threshold
          category: 75, // Below field threshold
        },
      };

      const extractedData = {
        title: 'Annual Report 2024',
        author: 'Unknown',
        date: '2024-01-01',
        category: 'Financial',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, documentSchema);

      expect(scores.overall).toBe(70);
      expect(checkResult.passed).toBe(false);
      expect(checkResult.requiresReview).toBe(true);
      expect(checkResult.flaggedFields).toContain('author');
      expect(checkResult.flaggedFields).toContain('category');
      expect(checkResult.flaggedFields).not.toContain('title');
      expect(checkResult.flaggedFields).not.toContain('date');
    });
  });

  describe('Real-world AI Response Formats', () => {
    const schema: Schema = {
      id: 'test-schema',
      name: 'Test Schema',
      version: '1.0.0',
      workspaceId: 'workspace-1',
      globalConfidenceThreshold: 70,
      fields: [
        {
          name: 'field1',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
        },
        {
          name: 'field2',
          type: SchemaFieldType.TEXT,
          required: true,
          validations: [],
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should handle AI response with fields array format', () => {
      const aiResponse = {
        fields: [
          { name: 'field1', value: 'value1', confidence: 0.85 },
          { name: 'field2', value: 'value2', confidence: 0.92 },
        ],
        model: 'gpt-4',
      };

      const extractedData = {
        field1: 'value1',
        field2: 'value2',
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, schema);

      expect(scores.fields.field1).toBe(85);
      expect(scores.fields.field2).toBe(92);
      expect(checkResult.passed).toBe(true);
    });

    it('should handle AI response with no explicit confidence', () => {
      const aiResponse = {
        model: 'claude-3-opus',
      };

      const extractedData = {
        field1: 'extracted value',
        field2: '', // Empty value
      };

      const scores = scorer.calculateConfidence(aiResponse, extractedData);
      const checkResult = scorer.checkThresholds(scores, schema);

      expect(scores.fields.field1).toBe(70); // Inferred from non-empty value
      expect(scores.fields.field2).toBe(30); // Inferred from empty value
      expect(checkResult.passed).toBe(false); // field2 below threshold
      expect(checkResult.flaggedFields).toContain('field2');
    });
  });
});
