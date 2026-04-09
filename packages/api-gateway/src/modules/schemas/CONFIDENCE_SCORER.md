# Confidence Scorer

The `ConfidenceScorer` class provides confidence scoring and threshold validation for AI-extracted data in the platform's workflow execution system.

## Overview

The Confidence Scoring system evaluates the quality and reliability of AI-extracted data by:
1. Generating confidence scores (0-100) for each extracted field
2. Comparing scores against schema-defined thresholds
3. Flagging outputs that require human review

This ensures data quality and enables human-in-the-loop workflows for uncertain extractions.

## Requirements Validated

- **Requirement 4.1**: Generate confidence scores (0-100) for each field
- **Requirement 4.5**: Route outputs to review queue if confidence is below threshold
- **Requirement 19.1**: Allow setting minimum confidence thresholds per field

## Usage

### Basic Example

```typescript
import { ConfidenceScorer, Schema } from './confidence-scorer';

const scorer = new ConfidenceScorer();

// AI extraction response
const aiResponse = {
  confidence: {
    invoiceNumber: 95,
    amount: 88,
    date: 72,
  },
  model: 'claude-3-sonnet',
};

const extractedData = {
  invoiceNumber: 'INV-001',
  amount: 1234.56,
  date: '2024-01-15',
};

// Calculate confidence scores
const scores = scorer.calculateConfidence(aiResponse, extractedData);
console.log(scores);
// {
//   overall: 85,
//   fields: { invoiceNumber: 95, amount: 88, date: 72 },
//   metadata: { model: 'claude-3-sonnet' }
// }

// Check against schema thresholds
const checkResult = scorer.checkThresholds(scores, schema);
console.log(checkResult);
// {
//   passed: true,
//   flaggedFields: [],
//   requiresReview: false
// }
```

### Schema Configuration

Schemas can define confidence thresholds at two levels:

1. **Global Threshold**: Applies to all fields unless overridden
2. **Field-Specific Threshold**: Overrides global threshold for specific fields

```typescript
const schema: Schema = {
  id: 'invoice-schema',
  name: 'Invoice Schema',
  globalConfidenceThreshold: 70, // Global threshold
  fields: [
    {
      name: 'invoiceNumber',
      type: SchemaFieldType.TEXT,
      required: true,
      confidenceThreshold: 90, // Field-specific threshold (overrides global)
    },
    {
      name: 'amount',
      type: SchemaFieldType.CURRENCY,
      required: true,
      confidenceThreshold: 90, // High threshold for financial data
    },
    {
      name: 'description',
      type: SchemaFieldType.TEXT,
      required: false,
      // Uses global threshold (70)
    },
  ],
  // ... other schema properties
};
```

### Recommended Thresholds

Based on field types and business requirements:

- **Financial Fields** (amount, currency): 90-100
- **Critical Identifiers** (invoice number, customer ID): 90-100
- **Contact Information** (email, phone): 80-90
- **Text Fields** (description, notes): 70-80
- **Optional Fields**: 50-70

## API Reference

### `calculateConfidence(aiResponse: any, extractedData: any): ConfidenceScores`

Calculates confidence scores from AI model response and extracted data.

**Parameters:**
- `aiResponse`: Raw response from AI model (may include confidence metadata)
- `extractedData`: Extracted field values

**Returns:** `ConfidenceScores` object with:
- `overall`: Overall confidence score (0-100)
- `fields`: Field-level confidence scores
- `metadata`: Optional metadata (model, processing time, tokens used)

**Supported AI Response Formats:**

1. **Direct confidence object:**
```typescript
{
  confidence: {
    field1: 85,
    field2: 92
  }
}
```

2. **Fields array with confidence:**
```typescript
{
  fields: [
    { name: 'field1', value: 'value1', confidence: 0.85 },
    { name: 'field2', value: 'value2', confidence: 0.92 }
  ]
}
```

3. **Embedded confidence in data:**
```typescript
{
  field1: { value: 'value1', confidence: 85 },
  field2: { value: 'value2', confidence: 92 }
}
```

**Confidence Inference:**

When AI doesn't provide explicit confidence, the scorer infers it from data characteristics:
- `null` or `undefined`: 0 (no data extracted)
- Empty string: 30 (extracted but empty)
- Non-empty value: 70 (default moderate confidence)

### `checkThresholds(scores: ConfidenceScores, schema: Schema): ConfidenceCheckResult`

Checks if confidence scores meet schema-defined thresholds.

**Parameters:**
- `scores`: Confidence scores from `calculateConfidence()`
- `schema`: Schema with threshold definitions

**Returns:** `ConfidenceCheckResult` object with:
- `passed`: Whether all thresholds are met
- `flaggedFields`: Array of field names below threshold
- `requiresReview`: Whether output needs human review
- `reason`: Optional explanation of why review is required

**Threshold Logic:**

1. For each field, use field-specific threshold if defined, otherwise use global threshold
2. Flag field if its confidence score is below the threshold
3. If no fields are flagged, check overall score against global threshold
4. If any fields are flagged OR overall score is below global threshold, require review

## Integration with Workflow Execution

The ConfidenceScorer is typically used in the workflow execution pipeline:

```typescript
// 1. AI Agent extracts data
const aiResponse = await aiAgent.extract(sourceData);
const extractedData = aiResponse.data;

// 2. Calculate confidence scores
const scorer = new ConfidenceScorer();
const scores = scorer.calculateConfidence(aiResponse, extractedData);

// 3. Validate against schema
const validator = new SchemaValidator();
const validationResult = validator.validate(extractedData, schema);

// 4. Check confidence thresholds
const confidenceCheck = scorer.checkThresholds(scores, schema);

// 5. Route to review if needed
if (!validationResult.valid || confidenceCheck.requiresReview) {
  await reviewQueue.add({
    executionId,
    sourceData,
    extractedData,
    confidenceScores: scores,
    validationErrors: validationResult.errors,
  });
} else {
  // Proceed to destination
  await destination.send(extractedData);
}
```

## Testing

The ConfidenceScorer includes comprehensive test coverage:

- **Unit Tests** (`confidence-scorer.test.ts`): 19 tests covering all methods and edge cases
- **Integration Tests** (`confidence-scorer.integration.test.ts`): 8 tests covering real-world scenarios

Run tests:
```bash
npm test -- confidence-scorer
```

## Examples

### Example 1: High Confidence - Auto-Approve

```typescript
const aiResponse = {
  confidence: { name: 95, email: 98, phone: 92 },
};
const extractedData = {
  name: 'Jane Smith',
  email: 'jane@example.com',
  phone: '+1-555-0123',
};

const scores = scorer.calculateConfidence(aiResponse, extractedData);
// { overall: 95, fields: { name: 95, email: 98, phone: 92 } }

const result = scorer.checkThresholds(scores, schema);
// { passed: true, requiresReview: false, flaggedFields: [] }
```

### Example 2: Low Confidence - Requires Review

```typescript
const aiResponse = {
  confidence: { name: 85, email: 65, phone: 78 },
};
const extractedData = {
  name: 'John Doe',
  email: 'john@maybe.com',
  phone: '+1-555-9876',
};

const scores = scorer.calculateConfidence(aiResponse, extractedData);
// { overall: 76, fields: { name: 85, email: 65, phone: 78 } }

const result = scorer.checkThresholds(scores, schema);
// {
//   passed: false,
//   requiresReview: true,
//   flaggedFields: ['email'],
//   reason: "Field 'email' confidence 65 is below threshold 80"
// }
```

### Example 3: Mixed Confidence Levels

```typescript
const aiResponse = {
  confidence: {
    invoiceNumber: 98,
    amount: 95,
    date: 72,
    vendor: 55,
  },
};

const scores = scorer.calculateConfidence(aiResponse, extractedData);
const result = scorer.checkThresholds(scores, invoiceSchema);
// {
//   passed: false,
//   requiresReview: true,
//   flaggedFields: ['vendor'],
//   reason: "Field 'vendor' confidence 55 is below threshold 70"
// }
```

## Best Practices

1. **Set Appropriate Thresholds**: Use higher thresholds (90+) for critical fields like financial data and identifiers
2. **Test with Real Data**: Validate threshold settings with actual AI extraction results
3. **Monitor Review Rates**: Track how often outputs are flagged for review and adjust thresholds accordingly
4. **Provide Context**: Include metadata (model, processing time) to help reviewers understand confidence scores
5. **Handle Missing Confidence**: The scorer gracefully handles AI responses without explicit confidence by inferring from data characteristics

## Related Components

- **SchemaValidator**: Validates data structure and constraints
- **ReviewService**: Manages human review queue for flagged outputs
- **WorkflowExecutor**: Orchestrates the complete execution pipeline

## Future Enhancements

Potential improvements for the confidence scoring system:

1. **Learning from Reviews**: Adjust thresholds based on human review outcomes
2. **Field-Type Specific Inference**: Better confidence inference based on field types
3. **Confidence Trends**: Track confidence scores over time to identify model degradation
4. **Multi-Model Consensus**: Combine confidence from multiple AI models
5. **Explainable Confidence**: Provide reasons for low confidence scores
