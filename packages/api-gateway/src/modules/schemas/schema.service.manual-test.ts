import { SchemaService, SchemaFieldType, ValidationType } from './schema.service';

/**
 * Manual test file for SchemaService
 * This is a simple test to verify the validation logic works correctly
 */

async function testSchemaValidation() {
  const schemaService = new SchemaService();

  // Test data
  const testSchema = {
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
            message: 'Invoice number must be at least 5 characters',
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
        name: 'email',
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
    globalConfidenceThreshold: 80,
    createdBy: 'test-user',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  console.log('Testing Schema Validation...\n');

  // Test 1: Valid data
  console.log('Test 1: Valid data');
  const validData = {
    invoiceNumber: 'INV-12345',
    amount: 1500.50,
    email: 'customer@example.com',
    dueDate: '2024-12-31',
  };

  const result1 = await testValidation(schemaService, testSchema, validData);
  console.log('Expected: valid=true, errors=0');
  console.log(`Result: valid=${result1.valid}, errors=${result1.errors.length}`);
  console.log(result1.valid && result1.errors.length === 0 ? '✓ PASS\n' : '✗ FAIL\n');

  // Test 2: Missing required field
  console.log('Test 2: Missing required field');
  const invalidData1 = {
    amount: 1500.50,
    email: 'customer@example.com',
  };

  const result2 = await testValidation(schemaService, testSchema, invalidData1);
  console.log('Expected: valid=false, errors=1 (missing invoiceNumber)');
  console.log(`Result: valid=${result2.valid}, errors=${result2.errors.length}`);
  console.log(
    !result2.valid && result2.errors.length === 1 && result2.errors[0].field === 'invoiceNumber'
      ? '✓ PASS\n'
      : '✗ FAIL\n'
  );

  // Test 3: Invalid email format
  console.log('Test 3: Invalid email format');
  const invalidData2 = {
    invoiceNumber: 'INV-12345',
    amount: 1500.50,
    email: 'not-an-email',
  };

  const result3 = await testValidation(schemaService, testSchema, invalidData2);
  console.log('Expected: valid=false, errors=1 (invalid email)');
  console.log(`Result: valid=${result3.valid}, errors=${result3.errors.length}`);
  console.log(
    !result3.valid && result3.errors.length === 1 && result3.errors[0].field === 'email'
      ? '✓ PASS\n'
      : '✗ FAIL\n'
  );

  // Test 4: Value below minimum
  console.log('Test 4: Value below minimum');
  const invalidData3 = {
    invoiceNumber: 'INV-12345',
    amount: -100,
    email: 'customer@example.com',
  };

  const result4 = await testValidation(schemaService, testSchema, invalidData3);
  console.log('Expected: valid=false, errors=1 (amount below minimum)');
  console.log(`Result: valid=${result4.valid}, errors=${result4.errors.length}`);
  console.log(
    !result4.valid && result4.errors.length === 1 && result4.errors[0].field === 'amount'
      ? '✓ PASS\n'
      : '✗ FAIL\n'
  );

  // Test 5: String too short
  console.log('Test 5: String too short');
  const invalidData4 = {
    invoiceNumber: 'INV',
    amount: 1500.50,
    email: 'customer@example.com',
  };

  const result5 = await testValidation(schemaService, testSchema, invalidData4);
  console.log('Expected: valid=false, errors=1 (invoiceNumber too short)');
  console.log(`Result: valid=${result5.valid}, errors=${result5.errors.length}`);
  console.log(
    !result5.valid && result5.errors.length === 1 && result5.errors[0].field === 'invoiceNumber'
      ? '✓ PASS\n'
      : '✗ FAIL\n'
  );

  // Test 6: Optional field missing (should be valid)
  console.log('Test 6: Optional field missing');
  const validData2 = {
    invoiceNumber: 'INV-12345',
    amount: 1500.50,
    email: 'customer@example.com',
    // dueDate is optional and missing
  };

  const result6 = await testValidation(schemaService, testSchema, validData2);
  console.log('Expected: valid=true, errors=0');
  console.log(`Result: valid=${result6.valid}, errors=${result6.errors.length}`);
  console.log(result6.valid && result6.errors.length === 0 ? '✓ PASS\n' : '✗ FAIL\n');

  console.log('All tests completed!');
}

async function testValidation(schemaService: any, schema: any, data: any) {
  // Mock the findOne method to return our test schema
  const originalFindOne = schemaService.findOne;
  schemaService.findOne = async () => schema;

  const result = await schemaService.validate('test-schema-id', 'test-workspace', data);

  // Restore original method
  schemaService.findOne = originalFindOne;

  return result;
}

// Run tests if this file is executed directly
if (require.main === module) {
  testSchemaValidation().catch(console.error);
}

export { testSchemaValidation };
