# Schema Module

This module implements the Schema data model and service for the platform evolution SMB focus feature.

## Overview

The Schema module provides schema-first output validation capabilities, allowing users to define expected data structures with field types, validations, and confidence thresholds.

## Components

### SchemaService

The `SchemaService` class provides CRUD operations and validation logic for schemas:

- **create**: Create a new schema
- **findAll**: List all schemas with pagination
- **findOne**: Get a schema by ID
- **update**: Update an existing schema
- **delete**: Delete a schema (with workflow usage check)
- **validate**: Validate data against a schema

### SchemaController

The `SchemaController` exposes REST API endpoints for schema management:

- `POST /api/schemas` - Create a new schema
- `GET /api/schemas` - List schemas (with pagination)
- `GET /api/schemas/:id` - Get a schema by ID
- `PUT /api/schemas/:id` - Update a schema
- `DELETE /api/schemas/:id` - Delete a schema
- `POST /api/schemas/:id/validate` - Validate data against a schema

## Supported Field Types

- `text` - String values
- `number` - Numeric values
- `date` - Date values
- `boolean` - Boolean values
- `email` - Email addresses (with format validation)
- `phone` - Phone numbers (with format validation)
- `currency` - Currency values (numeric)
- `enum` - Enumerated values
- `array` - Array values
- `object` - Object values

## Supported Validations

- `minLength` - Minimum string length
- `maxLength` - Maximum string length
- `pattern` - Regular expression pattern
- `minValue` - Minimum numeric value
- `maxValue` - Maximum numeric value
- `enumValues` - List of allowed values
- `format` - Format validation (for email, phone, etc.)

## Example Usage

### Creating a Schema

```json
POST /api/schemas
{
  "name": "Invoice Schema",
  "description": "Schema for invoice data extraction",
  "fields": [
    {
      "name": "invoiceNumber",
      "type": "text",
      "required": true,
      "validations": [
        {
          "type": "minLength",
          "value": 5,
          "message": "Invoice number must be at least 5 characters"
        }
      ],
      "confidenceThreshold": 90
    },
    {
      "name": "amount",
      "type": "currency",
      "required": true,
      "validations": [
        {
          "type": "minValue",
          "value": 0,
          "message": "Amount must be positive"
        }
      ],
      "confidenceThreshold": 95
    },
    {
      "name": "email",
      "type": "email",
      "required": true,
      "validations": []
    }
  ],
  "globalConfidenceThreshold": 80
}
```

### Validating Data

```json
POST /api/schemas/:id/validate
{
  "data": {
    "invoiceNumber": "INV-12345",
    "amount": 1500.50,
    "email": "customer@example.com"
  }
}
```

Response:
```json
{
  "valid": true,
  "errors": [],
  "warnings": []
}
```

## Testing

Run the validation tests:

```bash
npx ts-node src/modules/schemas/schema.service.test.ts
```

All tests should pass with ✓ PASS indicators.

## Requirements Satisfied

This implementation satisfies the following requirements from the platform-evolution-smb-focus spec:

- **Requirement 3.1**: Schema-first output system with field definitions
- **Requirement 3.2**: Support for multiple field types (text, number, date, boolean, email, phone, currency, enum, array, object)
- **Requirement 3.3**: Validation rules (required, min/max length, regex pattern, range, format)
- **Requirement 3.4**: Confidence thresholds per field and globally

## Database Schema

The Schema entity is defined in the Prisma schema:

```prisma
model Schema {
  id                        String   @id @default(uuid())
  name                      String
  description               String?
  version                   String   @default("1.0.0")
  workspaceId               String
  fields                    Json     // Array of SchemaField
  globalConfidenceThreshold Int?     // 0-100
  createdBy                 String
  createdAt                 DateTime @default(now())
  updatedAt                 DateTime @updatedAt

  workspace Workspace  @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  workflows Workflow[]

  @@index([workspaceId])
  @@index([createdBy])
}
```
