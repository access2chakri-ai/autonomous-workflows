# Architecture Fix: Direct Service Communication

## Problem
The execution engine was using axios/HTTP calls to communicate with the API gateway's ReviewService and SchemaService. This created unnecessary network overhead and coupling issues since both packages are in the same monorepo.

## Solution
Changed the architecture to use direct service imports and method calls instead of HTTP communication.

## Changes Made

### 1. Package Dependencies
**File:** `packages/execution-engine/package.json`
- Added `@workflow/api-gateway` as a dependency to enable direct imports

### 2. Service Exports
**File:** `packages/api-gateway/src/modules/schemas/index.ts` (NEW)
- Created index file to export SchemaService, SchemaValidator, and ConfidenceScorer
- Provides clean import path for other packages

### 3. Workflow Executor Refactoring
**File:** `packages/execution-engine/src/core/workflow-executor.ts`

#### Removed:
- `axios` import and all HTTP calls
- `validateOutput()` method (was making HTTP POST to validate endpoint)
- `checkConfidenceThresholds()` method (was duplicating logic)
- `createReviewTask()` method (was making HTTP POST to reviews endpoint)
- HTTP-based polling in `waitForReview()` and `getApprovedData()`

#### Added:
- Direct imports: `ReviewService`, `ReviewPriority`, `SchemaService`, `SchemaValidator`, `ConfidenceScorer`
- Service instances in constructor:
  ```typescript
  this.reviewService = new ReviewService();
  this.schemaService = new SchemaService();
  this.schemaValidator = new SchemaValidator();
  this.confidenceScorer = new ConfidenceScorer();
  ```

#### Updated Methods:
- `checkAndRouteToReview()`: Now uses direct service calls
  - `this.schemaService.findOne()` instead of HTTP GET
  - `this.schemaValidator.validate()` instead of HTTP POST
  - `this.confidenceScorer.checkThresholds()` instead of inline logic
  - `this.reviewService.createReviewTask()` instead of HTTP POST

- `waitForReview()`: Now queries database directly via Prisma
  - `prisma.reviewTask.findUnique()` instead of HTTP GET

- `getApprovedData()`: Now queries database directly via Prisma
  - `prisma.reviewTask.findUnique()` instead of HTTP GET

## Benefits

1. **Performance**: Eliminates network latency and HTTP overhead
2. **Reliability**: No network failures or timeout issues
3. **Type Safety**: Full TypeScript type checking across packages
4. **Simplicity**: Direct method calls are easier to understand and debug
5. **Consistency**: Both packages share the same Prisma client and database connection
6. **Maintainability**: Changes to service interfaces are caught at compile time

## Architecture Diagram

### Before (HTTP-based):
```
Execution Engine → HTTP → API Gateway → ReviewService
                                      → SchemaService
```

### After (Direct imports):
```
Execution Engine → Direct Import → ReviewService
                                 → SchemaService
                                 → SchemaValidator
                                 → ConfidenceScorer
```

## Testing
- No TypeScript compilation errors
- All service methods are properly typed
- Database queries use shared Prisma client

## Notes
- Both packages must be built in the correct order (api-gateway before execution-engine)
- The monorepo structure with `file:../api-gateway` dependency enables this pattern
- This is the correct architecture for monorepo packages that need to share code
