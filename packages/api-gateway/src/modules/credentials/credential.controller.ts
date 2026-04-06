import { Router, Response } from 'express';
import { CredentialService } from './credential.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { requirePermission } from '../../common/guards/permission.guard';
import { Permission } from '@workflow/shared';
import { z } from 'zod';

const router = Router();
const credentialService = new CredentialService();

// Validation schemas
const createCredentialSchema = z.object({
  name: z.string().min(1).max(255),
  type: z.string(),
  data: z.record(z.any()),
});

const updateCredentialSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  data: z.record(z.any()).optional(),
});

// GET /credentials
router.get(
  '/',
  authGuard,
  requirePermission(Permission.CREDENTIAL_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const credentials = await credentialService.findAll(req.user!.workspaceId);
      res.json(credentials);
    } catch (error) {
      next(error);
    }
  }
);

// POST /credentials
router.post(
  '/',
  authGuard,
  requirePermission(Permission.CREDENTIAL_CREATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = createCredentialSchema.parse(req.body) as any;
      const credential = await credentialService.create(
        req.user!.sub,
        req.user!.workspaceId,
        dto
      );
      res.status(201).json(credential);
    } catch (error) {
      next(error);
    }
  }
);

// GET /credentials/:id
router.get(
  '/:id',
  authGuard,
  requirePermission(Permission.CREDENTIAL_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const credential = await credentialService.findOne(
        req.params.id,
        req.user!.workspaceId
      );
      res.json(credential);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /credentials/:id
router.put(
  '/:id',
  authGuard,
  requirePermission(Permission.CREDENTIAL_UPDATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = updateCredentialSchema.parse(req.body) as any;
      const credential = await credentialService.update(
        req.params.id,
        req.user!.workspaceId,
        dto
      );
      res.json(credential);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /credentials/:id
router.delete(
  '/:id',
  authGuard,
  requirePermission(Permission.CREDENTIAL_DELETE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      await credentialService.delete(req.params.id, req.user!.workspaceId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// POST /credentials/:id/test
router.post(
  '/:id/test',
  authGuard,
  requirePermission(Permission.CREDENTIAL_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const success = await credentialService.testConnection(
        req.params.id,
        req.user!.workspaceId
      );
      res.json({ success, message: 'Connection successful' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
);

export default router;
