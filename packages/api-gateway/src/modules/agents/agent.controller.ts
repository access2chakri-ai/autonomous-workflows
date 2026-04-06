import { Router, Response } from 'express';
import { AgentService } from './agent.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { requirePermission } from '../../common/guards/permission.guard';
import { Permission } from '@workflow/shared';
import { z } from 'zod';
import multer from 'multer';
import { prisma } from '../../config/database';
import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

const router = Router();
const agentService = new AgentService();
const upload = multer({ dest: 'uploads/' });

// Validation schemas
const createAgentSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  systemPrompt: z.string().min(1),
  model: z.string().optional(),
  temperature: z.number().min(0).max(1).optional(),
  settings: z.record(z.any()).optional(),
});

const chatSchema = z.object({
  message: z.string().min(1),
  conversationId: z.string().optional(),
});

// POST /agents
router.post(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_CREATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = createAgentSchema.parse(req.body);
      const agent = await agentService.create(
        req.user!.sub,
        req.user!.workspaceId,
        dto
      );
      res.status(201).json(agent);
    } catch (error) {
      next(error);
    }
  }
);

// GET /agents
router.get(
  '/',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const agents = await agentService.findAll(req.user!.workspaceId);
      res.json(agents);
    } catch (error) {
      next(error);
    }
  }
);

// GET /agents/:id
router.get(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const agent = await agentService.findOne(
        req.params.id,
        req.user!.workspaceId
      );
      res.json(agent);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /agents/:id
router.put(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_UPDATE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = createAgentSchema.partial().parse(req.body);
      const agent = await agentService.update(
        req.params.id,
        req.user!.workspaceId,
        dto
      );
      res.json(agent);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /agents/:id
router.delete(
  '/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_DELETE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      await agentService.delete(req.params.id, req.user!.workspaceId);
      res.json({ message: 'Agent deleted' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /agents/:id/documents
router.post(
  '/:id/documents',
  authGuard,
  requirePermission(Permission.WORKFLOW_UPDATE),
  upload.single('file'),
  async (req: AuthRequest, res: Response, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Extract text from file
      const filePath = req.file.path;
      let content = '';

      if (req.file.mimetype === 'application/pdf') {
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdfParse(dataBuffer);
        content = data.text;
      } else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const result = await mammoth.extractRawText({ path: filePath });
        content = result.value;
      } else if (req.file.mimetype === 'text/plain' || req.file.mimetype === 'text/markdown') {
        content = fs.readFileSync(filePath, 'utf-8');
      } else {
        fs.unlinkSync(filePath);
        return res.status(400).json({ error: 'Unsupported file type' });
      }

      // Save file metadata
      const file = await prisma.file.create({
        data: {
          filename: `${Date.now()}_${req.file.originalname}`,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          path: filePath,
          bucket: 'agent-documents',
          uploadedBy: req.user!.sub,
        },
      });

      // Add document to agent
      const document = await agentService.addDocument(
        req.params.id,
        req.user!.workspaceId,
        file.id,
        content
      );

      res.status(201).json({
        ...document,
        file: {
          id: file.id,
          originalName: file.originalName,
          size: file.size,
        },
      });
    } catch (error) {
      // Clean up uploaded file on error
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      next(error);
    }
  }
);

// POST /agents/:id/chat
router.post(
  '/:id/chat',
  authGuard,
  requirePermission(Permission.WORKFLOW_EXECUTE),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const dto = chatSchema.parse(req.body);
      const result = await agentService.chat(
        req.params.id,
        req.user!.workspaceId,
        req.user!.sub,
        dto.message,
        dto.conversationId
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /agents/:id/conversations
router.get(
  '/:id/conversations',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const conversations = await agentService.getConversations(
        req.params.id,
        req.user!.workspaceId,
        req.user!.sub
      );
      res.json(conversations);
    } catch (error) {
      next(error);
    }
  }
);

// GET /conversations/:id
router.get(
  '/conversations/:id',
  authGuard,
  requirePermission(Permission.WORKFLOW_READ),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const conversation = await agentService.getConversation(
        req.params.id,
        req.user!.sub
      );
      res.json(conversation);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
