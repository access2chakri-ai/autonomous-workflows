import {
  INode,
  NodeType,
  NodeCategory,
  NodeExecutionContext,
  NodeExecutionOutput,
} from '@workflow/shared';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

export class FileUploadNode implements INode {
  type = NodeType.FILE_UPLOAD;
  category = NodeCategory.INPUT;

  async execute(context: NodeExecutionContext): Promise<NodeExecutionOutput> {
    try {
      const { config, input } = context;
      
      // Check for file in execution input first (from manual execution)
      let filePath = input?.filePath || config.filePath;
      let fileContent = input?.fileContent;
      let fileName = input?.fileName;
      let mimeType = input?.mimeType;

      // If no file provided, this is a trigger node that waits for input
      if (!filePath && !fileContent) {
        return {
          success: true,
          output: {
            status: 'waiting',
            message: 'Waiting for file upload',
          },
          logs: ['File upload node ready - waiting for file input'],
        };
      }

      let content: Buffer;
      let stats: any;
      let filename: string;

      if (fileContent) {
        // File provided as base64 content
        content = Buffer.from(fileContent, 'base64');
        filename = fileName || `upload_${Date.now()}`;
        stats = { size: content.length };
        
        if (!mimeType) {
          const ext = path.extname(filename);
          mimeType = this.getMimeType(ext);
        }
      } else if (filePath) {
        // File provided as path
        // Check if file exists
        if (!fs.existsSync(filePath)) {
          return {
            success: false,
            error: `File not found: ${filePath}`,
          };
        }

        // Read file metadata
        stats = fs.statSync(filePath);
        filename = path.basename(filePath);
        const ext = path.extname(filePath);
        mimeType = this.getMimeType(ext);

        // Read file content
        content = fs.readFileSync(filePath);
      } else {
        return {
          success: false,
          error: 'No file provided',
        };
      }

      // Store file metadata in database
      const file = await prisma.file.create({
        data: {
          filename: `${Date.now()}_${filename}`,
          originalName: filename,
          mimeType: mimeType,
          size: stats.size,
          path: filePath || '',
          bucket: 'workflow-files',
          uploadedBy: context.executionId,
          metadata: {
            executionId: context.executionId,
            workflowId: context.workflowId,
            nodeId: context.nodeId,
          } as any,
        },
      });

      context.logger.info('File uploaded', {
        fileId: file.id,
        filename: file.filename,
        size: file.size,
      });

      return {
        success: true,
        output: {
          fileId: file.id,
          filename: file.filename,
          originalName: file.originalName,
          mimeType: file.mimeType,
          size: file.size,
          path: filePath || '',
          content: content.toString('base64'),
        },
        logs: [`File uploaded: ${filename} (${stats.size} bytes)`],
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        logs: [`Error uploading file: ${error.message}`],
      };
    }
  }

  async validate(config: Record<string, any>): Promise<boolean> {
    return !!config.filePath;
  }

  getSchema(): any {
    return {
      type: 'object',
      properties: {
        filePath: {
          type: 'string',
          description: 'Path to the file to upload',
        },
      },
      required: ['filePath'],
    };
  }

  private getMimeType(ext: string): string {
    const mimeTypes: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.csv': 'text/csv',
      '.txt': 'text/plain',
      '.json': 'application/json',
    };
    return mimeTypes[ext.toLowerCase()] || 'application/octet-stream';
  }
}
