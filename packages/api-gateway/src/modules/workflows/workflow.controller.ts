import { Router, Response } from 'express';
import { WorkflowService } from './workflow.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { requirePermission } from '../../common/guards/permission.guard';
import { Permission } from '@workflow/shared';
import { z } from 'zod';

const router = Router();
const workflowService = new WorkflowService();

// Validation schemas
const createWorkflowSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  nodes: z.array(z.any()),
  edges: z.array(z.any()),
  triggers: z.array(z.string()).optional(),
  settings: z.record(z.any()).optional(),
});

const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).optional(),
  nodes: z.array(z.any()).optional(),
  edges: z.array(z.any()).optional(),
  triggers: z.array(z.string()).optional(),
  settings: z.record(z.any()).optional(),
});

// GET /workflows
router.get(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const workflows = await workflowService.findAll(req.user!.workspaceId, req.query);
      res.json(workflows);
    } catch (error) {
      next(error);
    }
  }
);

// POST /workflows
router.post(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_CREATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = createWorkflowSchema.parse(req.body) as any;
      const workflow = await workflowService.create(
        req.user!.sub,
        req.user!.workspaceId,
        dto
      );
      res.status(201).json(workflow);
    } catch (error) {
      next(error);
    }
  }
);

// GET /workflows/:id
router.get(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const workflow = await workflowService.findOne(req.params.id, req.user!.workspaceId);
      res.json(workflow);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /workflows/:id
router.put(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_UPDATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = updateWorkflowSchema.parse(req.body) as any;
      const workflow = await workflowService.update(
        req.params.id,
        req.user!.workspaceId,
        dto
      );
      res.json(workflow);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /workflows/:id
router.delete(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_DELETE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      await workflowService.delete(req.params.id, req.user!.workspaceId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
