import { Router, Response } from 'express';
import { SchemaService, CreateSchemaDto, UpdateSchemaDto } from './schema.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { requirePermission } from '../../common/guards/permission.guard';
import { Permission } from '@workflow/shared';
import { z } from 'zod';

const router = Router();
const schemaService = new SchemaService();

// Validation schemas
const fieldValidationSchema = z.object({
  type: z.enum(['minLength', 'maxLength', 'pattern', 'minValue', 'maxValue', 'enumValues', 'format']),
  value: z.any().optional(),
  message: z.string().optional(),
});

const schemaFieldSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['text', 'number', 'date', 'boolean', 'email', 'phone', 'currency', 'enum', 'array', 'object']),
  required: z.boolean(),
  description: z.string().optional(),
  validations: z.array(fieldValidationSchema),
  confidenceThreshold: z.number().min(0).max(100).optional(),
  defaultValue: z.any().optional(),
});

const createSchemaSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  fields: z.array(schemaFieldSchema).min(1),
  globalConfidenceThreshold: z.number().min(0).max(100).optional(),
});

const updateSchemaSchema = createSchemaSchema.partial();

const validateDataSchema = z.object({
  data: z.record(z.any()),
});

// POST /schemas - Create schema
router.post(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_CREATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = createSchemaSchema.parse(req.body) as CreateSchemaDto;
      const schema = await schemaService.create(
        req.user!.sub,
        req.user!.workspaceId,
        dto
      );
      res.status(201).json(schema);
    } catch (error) {
      next(error);
    }
  }
);

// GET /schemas - List schemas
router.get(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await schemaService.findAll(req.user!.workspaceId, page, limit);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /schemas/:id - Get schema by ID
router.get(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const schema = await schemaService.findOne(
        req.params.id,
        req.user!.workspaceId
      );
      res.json(schema);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /schemas/:id - Update schema
router.put(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_UPDATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = updateSchemaSchema.parse(req.body) as UpdateSchemaDto;
      const schema = await schemaService.update(
        req.params.id,
        req.user!.workspaceId,
        dto
      );
      res.json(schema);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /schemas/:id - Delete schema
router.delete(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_DELETE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      await schemaService.delete(req.params.id, req.user!.workspaceId);
      res.json({ success: true, message: 'Schema deleted' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /schemas/:id/validate - Validate data against schema
router.post(
  '/:id/validate',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { data } = validateDataSchema.parse(req.body);
      const result = await schemaService.validate(
        req.params.id,
        req.user!.workspaceId,
        data
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
