import { SchemaField, SchemaFieldType, FieldValidation, ValidationType } from './schema.service';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  type: string;
  message: string;
  value?: any;
}

export interface ValidationWarning {
  field: string;
  message: string;
  confidenceScore?: number;
  threshold?: number;
}

export interface FieldValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface Schema {
  id: string;
  name: string;
  description?: string;
  version: string;
  workspaceId: string;
  fields: SchemaField[];
  globalConfidenceThreshold?: number;
  createdAt: Date;
  updatedAt: Date;
}

export class SchemaValidator {
  /**
   * Validate data against a schema
   * @param data - The data to validate
   * @param schema - The schema to validate against
   * @returns ValidationResult with errors and warnings
   */
  validate(data: any, schema: Schema): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate each field in the schema
    for (const field of schema.fields) {
      const value = data[field.name];

      // Check required fields
      if (field.required && (value === undefined || value === null || value === '')) {
        errors.push({
          field: field.name,
          type: 'required',
          message: `Field '${field.name}' is required`,
          value,
        });
        continue;
      }

      // Skip validation if field is optional and not provided
      if (!field.required && (value === undefined || value === null)) {
        continue;
      }

      // Validate field type
      const typeError = this.validateFieldType(field, value);
      if (typeError) {
        errors.push(typeError);
        continue;
      }

      // Validate field constraints
      for (const validation of field.validations) {
        const validationError = this.validateConstraint(field, value, validation);
        if (validationError) {
          errors.push(validationError);
        }
      }
    }

    const valid = errors.length === 0;

    return {
      valid,
      errors,
      warnings,
    };
  }

  /**
   * Validate a single field value
   * @param value - The value to validate
   * @param field - The field definition
   * @returns FieldValidationResult with errors
   */
  validateField(value: any, field: SchemaField): FieldValidationResult {
    const errors: ValidationError[] = [];

    // Check required
    if (field.required && (value === undefined || value === null || value === '')) {
      errors.push({
        field: field.name,
        type: 'required',
        message: `Field '${field.name}' is required`,
        value,
      });
      return { valid: false, errors };
    }

    // Skip validation if field is optional and not provided
    if (!field.required && (value === undefined || value === null)) {
      return { valid: true, errors: [] };
    }

    // Validate field type
    const typeError = this.validateFieldType(field, value);
    if (typeError) {
      errors.push(typeError);
      return { valid: false, errors };
    }

    // Validate field constraints
    for (const validation of field.validations) {
      const validationError = this.validateConstraint(field, value, validation);
      if (validationError) {
        errors.push(validationError);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate field type
   * @param field - The field definition
   * @param value - The value to validate
   * @returns ValidationError if type is invalid, null otherwise
   */
  private validateFieldType(field: SchemaField, value: any): ValidationError | null {
    switch (field.type) {
      case SchemaFieldType.TEXT:
        if (typeof value !== 'string') {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be a string`,
            value,
          };
        }
        break;

      case SchemaFieldType.NUMBER:
      case SchemaFieldType.CURRENCY:
        if (typeof value !== 'number' && isNaN(Number(value))) {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be a number`,
            value,
          };
        }
        break;

      case SchemaFieldType.BOOLEAN:
        if (typeof value !== 'boolean') {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be a boolean`,
            value,
          };
        }
        break;

      case SchemaFieldType.DATE:
        if (isNaN(Date.parse(value))) {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be a valid date`,
            value,
          };
        }
        break;

      case SchemaFieldType.EMAIL:
        if (typeof value !== 'string' || !this.isValidEmail(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid email address`,
            value,
          };
        }
        break;

      case SchemaFieldType.PHONE:
        if (typeof value !== 'string' || !this.isValidPhone(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid phone number`,
            value,
          };
        }
        break;

      case SchemaFieldType.ARRAY:
        if (!Array.isArray(value)) {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be an array`,
            value,
          };
        }
        break;

      case SchemaFieldType.OBJECT:
        if (typeof value !== 'object' || Array.isArray(value) || value === null) {
          return {
            field: field.name,
            type: 'type',
            message: `Field '${field.name}' must be an object`,
            value,
          };
        }
        break;

      case SchemaFieldType.ENUM:
        // Enum validation is handled by ENUM_VALUES constraint
        break;
    }

    return null;
  }

  /**
   * Validate a field constraint
   * @param field - The field definition
   * @param value - The value to validate
   * @param validation - The validation rule
   * @returns ValidationError if constraint is violated, null otherwise
   */
  private validateConstraint(
    field: SchemaField,
    value: any,
    validation: FieldValidation
  ): ValidationError | null {
    switch (validation.type) {
      case ValidationType.MIN_LENGTH:
        if (typeof value === 'string' && value.length < validation.value) {
          return {
            field: field.name,
            type: 'minLength',
            message:
              validation.message ||
              `Field '${field.name}' must be at least ${validation.value} characters`,
            value,
          };
        }
        if (Array.isArray(value) && value.length < validation.value) {
          return {
            field: field.name,
            type: 'minLength',
            message:
              validation.message ||
              `Field '${field.name}' must have at least ${validation.value} items`,
            value,
          };
        }
        break;

      case ValidationType.MAX_LENGTH:
        if (typeof value === 'string' && value.length > validation.value) {
          return {
            field: field.name,
            type: 'maxLength',
            message:
              validation.message ||
              `Field '${field.name}' must be at most ${validation.value} characters`,
            value,
          };
        }
        if (Array.isArray(value) && value.length > validation.value) {
          return {
            field: field.name,
            type: 'maxLength',
            message:
              validation.message ||
              `Field '${field.name}' must have at most ${validation.value} items`,
            value,
          };
        }
        break;

      case ValidationType.PATTERN:
        if (typeof value === 'string' && !new RegExp(validation.value).test(value)) {
          return {
            field: field.name,
            type: 'pattern',
            message:
              validation.message || `Field '${field.name}' does not match required pattern`,
            value,
          };
        }
        break;

      case ValidationType.MIN_VALUE:
        const numValue = Number(value);
        if (!isNaN(numValue) && numValue < validation.value) {
          return {
            field: field.name,
            type: 'minValue',
            message:
              validation.message ||
              `Field '${field.name}' must be at least ${validation.value}`,
            value,
          };
        }
        break;

      case ValidationType.MAX_VALUE:
        const maxNumValue = Number(value);
        if (!isNaN(maxNumValue) && maxNumValue > validation.value) {
          return {
            field: field.name,
            type: 'maxValue',
            message:
              validation.message || `Field '${field.name}' must be at most ${validation.value}`,
            value,
          };
        }
        break;

      case ValidationType.ENUM_VALUES:
        if (!validation.value.includes(value)) {
          return {
            field: field.name,
            type: 'enum',
            message:
              validation.message ||
              `Field '${field.name}' must be one of: ${validation.value.join(', ')}`,
            value,
          };
        }
        break;

      case ValidationType.FORMAT:
        const formatError = this.validateFormat(field, value, validation.value);
        if (formatError) {
          return formatError;
        }
        break;
    }

    return null;
  }

  /**
   * Validate format constraint
   * @param field - The field definition
   * @param value - The value to validate
   * @param format - The format to validate against
   * @returns ValidationError if format is invalid, null otherwise
   */
  private validateFormat(field: SchemaField, value: any, format: string): ValidationError | null {
    switch (format) {
      case 'email':
        if (!this.isValidEmail(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid email address`,
            value,
          };
        }
        break;

      case 'phone':
        if (!this.isValidPhone(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid phone number`,
            value,
          };
        }
        break;

      case 'url':
        if (!this.isValidUrl(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid URL`,
            value,
          };
        }
        break;

      case 'date':
        if (isNaN(Date.parse(value))) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid date`,
            value,
          };
        }
        break;

      case 'uuid':
        if (!this.isValidUuid(value)) {
          return {
            field: field.name,
            type: 'format',
            message: `Field '${field.name}' must be a valid UUID`,
            value,
          };
        }
        break;
    }

    return null;
  }

  /**
   * Validate email format
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate phone format
   */
  private isValidPhone(phone: string): boolean {
    // Basic phone validation - accepts various formats
    const phoneRegex = /^[\d\s\-\+\(\)]+$/;
    return phoneRegex.test(phone) && phone.replace(/\D/g, '').length >= 10;
  }

  /**
   * Validate URL format
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate UUID format
   */
  private isValidUuid(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }
}
