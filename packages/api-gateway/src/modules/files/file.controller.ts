import { Router, Response } from 'express';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const router = Router();
const prisma = new PrismaClient();

// GET /files/:id/download
router.get(
  '/:id/download',
  authGuard,
  async (req: AuthRequest, res: Response, next) => {
    try {
      console.log('Download request for file ID:', req.params.id);
      
      const file = await prisma.file.findUnique({
        where: { id: req.params.id },
      });

      console.log('File from database:', file);

      if (!file) {
        console.error('File not found in database:', req.params.id);
        return res.status(404).json({ error: 'File not found' });
      }

      // Handle both absolute and relative paths
      let filePath = file.path;
      
      // If path is relative, try multiple locations
      if (!path.isAbsolute(filePath)) {
        const workspaceRoot = path.resolve(process.cwd(), '../..');
        
        // Try workspace root first
        let resolvedPath = path.resolve(workspaceRoot, filePath);
        
        // If not found, try execution-engine directory
        if (!fs.existsSync(resolvedPath)) {
          resolvedPath = path.resolve(workspaceRoot, 'packages', 'execution-engine', filePath);
        }
        
        filePath = resolvedPath;
      }
      
      console.log('Resolved file path:', filePath);
      console.log('File exists:', fs.existsSync(filePath));
      
      if (!fs.existsSync(filePath)) {
        console.error('File not found on disk:', filePath);
        return res.status(404).json({ 
          error: 'File not found on disk',
          path: filePath 
        });
      }

      // Set proper headers for file download
      res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
      res.setHeader('Content-Length', file.size.toString());
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
      
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    } catch (error) {
      console.error('File download error:', error);
      next(error);
    }
  }
);

// GET /files/:id
router.get(
  '/:id',
  authGuard,
  async (req: AuthRequest, res: Response, next) => {
    try {
      const file = await prisma.file.findUnique({
        where: { id: req.params.id },
      });

      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }

      res.json(file);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
