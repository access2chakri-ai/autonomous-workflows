import { Router, Response } from 'express';
import { ExecutionService } from './execution.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { requirePermission } from '../../common/guards/permission.guard';
import { Permission } from '@workflow/shared';
import { z } from 'zod';

const router = Router();
const executionService = new ExecutionService();

// Validation schemas
const startExecutionSchema = z.object({
  workflowId: z.string().uuid(),
  input: z.record(z.any()).optional(),
  triggerType: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

// POST /executions
router.post(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_EXECUTE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = startExecutionSchema.parse(req.body);
      const execution = await executionService.startExecution(
        req.user!.sub,
        req.user!.workspaceId,
        dto as any
      );
      res.status(201).json(execution);
    } catch (error) {
      next(error);
    }
  }
);

// GET /executions
router.get(
  '/',
  authGuard,
  requirePermission(Permission.EXECUTION_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const executions = await executionService.findAll(
        req.user!.workspaceId,
        req.query
      );
      res.json(executions);
    } catch (error) {
      next(error);
    }
  }
);

// GET /executions/stats
router.get(
  '/stats',
  authGuard,
  requirePermission(Permission.EXECUTION_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const stats = await executionService.getStats(req.user!.workspaceId);
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }
);

// GET /executions/:id
router.get(
  '/:id',
  authGuard,
  requirePermission(Permission.EXECUTION_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const execution = await executionService.findOne(
        req.params.id,
        req.user!.workspaceId
      );
      res.json(execution);
    } catch (error) {
      next(error);
    }
  }
);

// POST /executions/:id/cancel
router.post(
  '/:id/cancel',
  authGuard,
  requirePermission(Permission.EXECUTION_CANCEL),
  async (req: AuthRequest, res: Response, next) => {
    try {
      await executionService.cancelExecution(
        req.params.id,
        req.user!.workspaceId
      );
      res.json({ message: 'Execution cancelled' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
