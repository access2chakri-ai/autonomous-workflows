import { SchemaField } from './schema.service';

export interface ConfidenceScores {
  overall: number; // 0-100
  fields: Record<string, number>; // field name -> confidence score
  metadata?: {
    model?: string;
    processingTime?: number;
    tokensUsed?: number;
  };
}

export interface ConfidenceCheckResult {
  passed: boolean;
  flaggedFields: string[];
  requiresReview: boolean;
  reason?: string;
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

/**
 * ConfidenceScorer calculates and validates confidence scores for AI-extracted data
 * 
 * **Validates: Requirements 4.1, 4.5, 19.1**
 */
export class ConfidenceScorer {
  /**
   * Calculate confidence scores from AI model response
   * 
   * This method extracts confidence scores from the AI response and generates
   * an overall confidence score based on field-level scores.
   * 
   * @param aiResponse - The raw response from the AI model
   * @param extractedData - The extracted data fields
   * @returns ConfidenceScores with overall and field-level scores
   * 
   * **Validates: Requirement 4.1** - Generate confidence scores (0-100) for each field
   */
  calculateConfidence(aiResponse: any, extractedData: any): ConfidenceScores {
    const fieldScores: Record<string, number> = {};
    
    // Extract confidence scores from AI response
    // AI responses may include confidence in various formats:
    // 1. Direct confidence field per extracted field
    // 2. Confidence array parallel to data
    // 3. Metadata with confidence information
    
    if (aiResponse?.confidence) {
      // Handle direct confidence object
      if (typeof aiResponse.confidence === 'object' && !Array.isArray(aiResponse.confidence)) {
        for (const [key, value] of Object.entries(aiResponse.confidence)) {
          if (typeof value === 'number') {
            fieldScores[key] = this.normalizeScore(value);
          }
        }
      }
    }
    
    // If AI response includes field-level confidence in the data structure
    if (aiResponse?.fields && Array.isArray(aiResponse.fields)) {
      for (const field of aiResponse.fields) {
        if (field.name && typeof field.confidence === 'number') {
          fieldScores[field.name] = this.normalizeScore(field.confidence);
        }
      }
    }
    
    // For extracted data, check if confidence is embedded
    if (extractedData && typeof extractedData === 'object') {
      for (const [key, value] of Object.entries(extractedData)) {
        // Check if value has confidence metadata
        if (value && typeof value === 'object' && 'confidence' in value) {
          fieldScores[key] = this.normalizeScore((value as any).confidence);
        } else if (!(key in fieldScores)) {
          // If no confidence provided, use a default based on data presence
          fieldScores[key] = this.inferConfidence(value);
        }
      }
    }
    
    // Calculate overall confidence as the average of field scores
    const scores = Object.values(fieldScores);
    const overall = scores.length > 0
      ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : 0;
    
    // Extract metadata if available
    const metadata: ConfidenceScores['metadata'] = {};
    if (aiResponse?.model) {
      metadata.model = aiResponse.model;
    }
    if (aiResponse?.processingTime) {
      metadata.processingTime = aiResponse.processingTime;
    }
    if (aiResponse?.tokensUsed) {
      metadata.tokensUsed = aiResponse.tokensUsed;
    }
    
    return {
      overall,
      fields: fieldScores,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
  }
  
  /**
   * Check if confidence scores meet schema thresholds
   * 
   * Compares field-level and overall confidence scores against schema-defined
   * thresholds to determine if the output requires human review.
   * 
   * @param scores - The confidence scores to check
   * @param schema - The schema with threshold definitions
   * @returns ConfidenceCheckResult indicating if thresholds are met
   * 
   * **Validates: Requirements 4.5, 19.1** - Route to review if below threshold, 
   * allow setting minimum confidence thresholds per field
   */
  checkThresholds(scores: ConfidenceScores, schema: Schema): ConfidenceCheckResult {
    const flaggedFields: string[] = [];
    const reasons: string[] = [];
    
    // Check field-level thresholds
    for (const field of schema.fields) {
      const fieldScore = scores.fields[field.name];
      
      // Skip if field not in scores (might be optional)
      if (fieldScore === undefined) {
        continue;
      }
      
      // Determine threshold: field-specific or global
      const threshold = field.confidenceThreshold ?? schema.globalConfidenceThreshold;
      
      // If threshold is defined and score is below it, flag the field
      if (threshold !== undefined && fieldScore < threshold) {
        flaggedFields.push(field.name);
        reasons.push(
          `Field '${field.name}' confidence ${fieldScore} is below threshold ${threshold}`
        );
      }
    }
    
    // Check global threshold against overall score if no field-specific issues
    if (flaggedFields.length === 0 && schema.globalConfidenceThreshold !== undefined) {
      if (scores.overall < schema.globalConfidenceThreshold) {
        reasons.push(
          `Overall confidence ${scores.overall} is below global threshold ${schema.globalConfidenceThreshold}`
        );
      }
    }
    
    const requiresReview = flaggedFields.length > 0 || reasons.length > 0;
    const passed = !requiresReview;
    
    return {
      passed,
      flaggedFields,
      requiresReview,
      reason: reasons.length > 0 ? reasons.join('; ') : undefined,
    };
  }
  
  /**
   * Normalize a confidence score to 0-100 range
   * 
   * @param score - Raw confidence score (may be 0-1 or 0-100)
   * @returns Normalized score in 0-100 range
   */
  private normalizeScore(score: number): number {
    // Clamp to valid range
    if (score < 0) return 0;
    if (score > 100) return 100;
    
    // If score appears to be in 0-1 range, convert to 0-100
    if (score <= 1) {
      return Math.round(score * 100);
    }
    
    return Math.round(score);
  }
  
  /**
   * Infer confidence score based on data characteristics
   * 
   * When AI doesn't provide explicit confidence, infer it from the data:
   * - null/undefined: 0 (no data extracted)
   * - empty string: 30 (extracted but empty)
   * - non-empty value: 70 (default moderate confidence)
   * 
   * @param value - The extracted field value
   * @returns Inferred confidence score
   */
  private inferConfidence(value: any): number {
    if (value === null || value === undefined) {
      return 0;
    }
    
    if (typeof value === 'string' && value.trim() === '') {
      return 30;
    }
    
    // Default moderate confidence for present values
    return 70;
  }
}
