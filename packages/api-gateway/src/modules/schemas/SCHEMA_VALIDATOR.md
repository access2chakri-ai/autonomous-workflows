# Schema Validator

The `SchemaValidator` class provides robust validation for workflow outputs against defined schemas. It validates field types, constraints, and formats to ensure data quality.

## Features

- **Type Validation**: Validates all field types (text, number, date, boolean, email, phone, currency, enum, array, object)
- **Constraint Validation**: Enforces validation rules (required, minLength, maxLength, pattern, minValue, maxValue, enumValues, format)
- **Detailed Error Reporting**: Returns comprehensive validation results with field-level errors
- **Standalone or Integrated**: Can be used independently or through SchemaService

## Usage

### Through SchemaService (Recommended)

```typescript
import { SchemaService } from './schema.service';

const schemaService = new SchemaService();

// Validate data against a schema
const result = await schemaService.validate(schemaId, workspaceId, data);

if (result.valid) {
  console.log('Data is valid!');
} else {
  console.log('Validation errors:', result.errors);
}
```

### Standalone Usage

```typescript
import { SchemaValidator } from './schema-validator';
import { SchemaFieldType, ValidationType } from './schema.service';

const validator = new SchemaValidator();

const schema = {
  id: '1',
  name: 'User Schema',
  version: '1.0.0',
  workspaceId: 'ws1',
  fields: [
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
  email: 'user@example.com',
  age: 25,
};

const result = validator.validate(data, schema);
```

## Supported Field Types

| Type | Description | Example |
|------|-------------|---------|
| `TEXT` | String values | `"Hello World"` |
| `NUMBER` | Numeric values | `42`, `3.14` |
| `DATE` | Date values | `"2024-01-01"`, `"2024-01-01T10:00:00Z"` |
| `BOOLEAN` | Boolean values | `true`, `false` |
| `EMAIL` | Email addresses | `"user@example.com"` |
| `PHONE` | Phone numbers | `"+1-555-123-4567"` |
| `CURRENCY` | Currency values | `99.99` |
| `ENUM` | Enumerated values | `"active"` (from allowed list) |
| `ARRAY` | Array values | `[1, 2, 3]` |
| `OBJECT` | Object values | `{ key: "value" }` |

## Supported Validation Rules

### MIN_LENGTH
Minimum length for strings or arrays.

```typescript
{
  type: ValidationType.MIN_LENGTH,
  value: 5,
  message: 'Must be at least 5 characters' // optional
}
```

### MAX_LENGTH
Maximum length for strings or arrays.

```typescript
{
  type: ValidationType.MAX_LENGTH,
  value: 100,
  message: 'Must be at most 100 characters' // optional
}
```

### PATTERN
Regular expression pattern for strings.

```typescript
{
  type: ValidationType.PATTERN,
  value: '^[A-Z]{3}-\\d{5}$',
  message: 'Must match format ABC-12345' // optional
}
```

### MIN_VALUE
Minimum value for numbers.

```typescript
{
  type: ValidationType.MIN_VALUE,
  value: 0,
  message: 'Must be positive' // optional
}
```

### MAX_VALUE
Maximum value for numbers.

```typescript
{
  type: ValidationType.MAX_VALUE,
  value: 100,
  message: 'Must be at most 100' // optional
}
```

### ENUM_VALUES
Allowed values from a list.

```typescript
{
  type: ValidationType.ENUM_VALUES,
  value: ['active', 'inactive', 'pending'],
  message: 'Must be a valid status' // optional
}
```

### FORMAT
Predefined format validation.

Supported formats:
- `email`: Email address format
- `phone`: Phone number format
- `url`: URL format
- `date`: Date format
- `uuid`: UUID format

```typescript
{
  type: ValidationType.FORMAT,
  value: 'email',
  message: 'Must be a valid email' // optional
}
```

## Validation Result

The validator returns a `ValidationResult` object:

```typescript
interface ValidationResult {
  valid: boolean;              // Overall validation status
  errors: ValidationError[];   // Array of validation errors
  warnings: ValidationWarning[]; // Array of warnings (future use)
}

interface ValidationError {
  field: string;    // Field name that failed validation
  type: string;     // Error type (e.g., 'required', 'minLength', 'type')
  message: string;  // Human-readable error message
  value?: any;      // The invalid value
}
```

## Examples

### Example 1: Invoice Schema

```typescript
const invoiceSchema = {
  id: 'invoice-schema',
  name: 'Invoice Schema',
  version: '1.0.0',
  workspaceId: 'ws1',
  fields: [
    {
      name: 'invoiceNumber',
      type: SchemaFieldType.TEXT,
      required: true,
      validations: [
        {
          type: ValidationType.PATTERN,
          value: '^INV-\\d{5}$',
          message: 'Invoice number must be in format INV-12345',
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
          message: 'Amount must be positive',
        },
      ],
    },
    {
      name: 'customerEmail',
      type: SchemaFieldType.EMAIL,
      required: true,
      validations: [],
    },
    {
      name: 'dueDate',
      type: SchemaFieldType.DATE,
      required: false,
      validations: [],
    },
  ],
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Valid data
const validInvoice = {
  invoiceNumber: 'INV-12345',
  amount: 1500.50,
  customerEmail: 'customer@example.com',
  dueDate: '2024-12-31',
};

const result = validator.validate(validInvoice, invoiceSchema);
// result.valid === true
```

### Example 2: User Registration Schema

```typescript
const userSchema = {
  id: 'user-schema',
  name: 'User Registration Schema',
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
        {
          type: ValidationType.MAX_LENGTH,
          value: 20,
        },
        {
          type: ValidationType.PATTERN,
          value: '^[a-zA-Z0-9_]+$',
          message: 'Username can only contain letters, numbers, and underscores',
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
      name: 'age',
      type: SchemaFieldType.NUMBER,
      required: true,
      validations: [
        {
          type: ValidationType.MIN_VALUE,
          value: 18,
          message: 'Must be at least 18 years old',
        },
      ],
    },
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

// Invalid data
const invalidUser = {
  username: 'ab', // Too short
  email: 'not-an-email', // Invalid format
  age: 15, // Below minimum
  status: 'deleted', // Not in enum
};

const result = validator.validate(invalidUser, userSchema);
// result.valid === false
// result.errors will contain 4 errors
```

## Field Validation Method

You can also validate individual fields:

```typescript
const field = {
  name: 'email',
  type: SchemaFieldType.EMAIL,
  required: true,
  validations: [],
};

const result = validator.validateField('user@example.com', field);
// result.valid === true
```

## Integration with Workflow Execution

The SchemaValidator is designed to be used in the workflow execution pipeline:

1. **Agent Processing**: AI or rule-based agents extract/transform data
2. **Schema Validation**: SchemaValidator validates the output
3. **Review Routing**: If validation fails or confidence is low, route to review queue
4. **Destination Delivery**: If validation passes, send to destination

```typescript
// In workflow execution
const extractedData = await agent.process(sourceData);
const validationResult = await schemaService.validate(schemaId, workspaceId, extractedData);

if (!validationResult.valid) {
  // Route to review queue
  await reviewService.createReviewTask({
    executionId,
    workflowId,
    sourceData,
    extractedData,
    validationErrors: validationResult.errors,
  });
} else {
  // Send to destination
  await destination.send(extractedData);
}
```

## Testing

The SchemaValidator includes comprehensive test coverage:

- Unit tests for all field types
- Unit tests for all validation rules
- Integration tests with SchemaService
- Edge case handling

Run tests:
```bash
npm test -- schema-validator.test.ts
npm test -- schema-integration.test.ts
```

## Requirements Satisfied

This implementation satisfies the following requirements from the spec:

- **Requirement 18.1**: Validates all workflow outputs against configured schema
- **Requirement 18.2**: Checks data type, required constraint, length constraints, format patterns, range constraints, enum values
- **Requirement 18.6**: Validates nested objects and arrays in schemas

## Future Enhancements

- Confidence threshold checking (integrated with AI confidence scores)
- Custom validation functions for complex business rules
- Nested schema validation for complex objects
- Async validation for external lookups
- Validation caching for performance
