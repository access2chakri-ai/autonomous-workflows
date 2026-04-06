import {
  INode,
  NodeType,
  NodeCategory,
  NodeExecutionContext,
  NodeExecutionOutput,
} from '@workflow/shared';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class ExcelExportNode implements INode {
  type = NodeType.EXCEL_EXPORT;
  category = NodeCategory.OUTPUT;

  async execute(context: NodeExecutionContext): Promise<NodeExecutionOutput> {
    try {
      const { config, input } = context;
      
      // Generate a meaningful filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
      const defaultFilename = `workflow_export_${timestamp}.xlsx`;
      const filename = config.filename || defaultFilename;
      const sheetName = config.sheetName || 'Sheet1';
      const outputPath = config.outputPath || './exports';

      // Get data to export
      const data = this.extractData(input);

      if (!data || (Array.isArray(data) && data.length === 0)) {
        return {
          success: false,
          error: 'No data to export',
        };
      }

      context.logger.info('Creating Excel file', {
        filename,
        recordCount: Array.isArray(data) ? data.length : 1,
      });

      // Create workbook
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(sheetName);

      // Convert data to array if single object
      const records = Array.isArray(data) ? data : [data];

      // Get columns from first record
      const columns = Object.keys(records[0]);

      // Add header row
      worksheet.addRow(columns);

      // Style header
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };

      // Add data rows
      for (const record of records) {
        const row = columns.map((col) => {
          const value = record[col];
          // Handle nested objects and arrays
          if (value && typeof value === 'object') {
            return JSON.stringify(value, null, 2);
          }
          return value;
        });
        worksheet.addRow(row);
      }

      // Auto-fit columns
      worksheet.columns.forEach((column) => {
        let maxLength = 0;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const length = cell.value ? cell.value.toString().length : 10;
          if (length > maxLength) {
            maxLength = length;
          }
        });
        column.width = Math.min(maxLength + 2, 50);
      });

      // Ensure output directory exists
      if (!fs.existsSync(outputPath)) {
        fs.mkdirSync(outputPath, { recursive: true });
      }

      // Save file
      const fullPath = path.join(outputPath, filename);
      await workbook.xlsx.writeFile(fullPath);

      // Store file metadata
      const stats = fs.statSync(fullPath);
      const file = await prisma.file.create({
        data: {
          filename,
          originalName: filename,
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          size: stats.size,
          path: fullPath,
          bucket: 'workflow-exports',
          uploadedBy: context.executionId,
          metadata: {
            executionId: context.executionId,
            workflowId: context.workflowId,
            nodeId: context.nodeId,
            recordCount: records.length,
          } as any,
        },
      });

      context.logger.info('Excel file created', {
        fileId: file.id,
        path: fullPath,
        size: stats.size,
      });

      return {
        success: true,
        output: {
          fileId: file.id,
          filename,
          path: fullPath,
          size: stats.size,
          recordCount: records.length,
        },
        logs: [
          `Created Excel file: ${filename}`,
          `Exported ${records.length} record(s)`,
          `File size: ${(stats.size / 1024).toFixed(2)} KB`,
          `Saved to: ${fullPath}`,
        ],
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        logs: [`Error creating Excel file: ${error.message}`],
      };
    }
  }

  private extractData(input: any): any {
    // Try to find data in various places
    if (input.extractedData) {
      return this.flattenForExcel(input.extractedData);
    }

    if (input.data) {
      return this.flattenForExcel(input.data);
    }

    // Check previous node outputs
    for (const key in input) {
      const value = input[key];
      if (value && typeof value === 'object') {
        if (value.extractedData) {
          return this.flattenForExcel(value.extractedData);
        }
        if (value.data) {
          return this.flattenForExcel(value.data);
        }
        // If it looks like data (has properties), use it
        if (Object.keys(value).length > 0 && !value.fileId) {
          return this.flattenForExcel(value);
        }
      }
    }

    return this.flattenForExcel(input);
  }

  private flattenForExcel(obj: any, prefix: string = ''): any {
    // If it's a simple value or array, return as is
    if (obj === null || obj === undefined || typeof obj !== 'object') {
      return obj;
    }

    // If it's an array of objects, return the array (will create multiple rows)
    if (Array.isArray(obj) && obj.length > 0 && typeof obj[0] === 'object') {
      return obj.map(item => this.flattenObject(item));
    }

    // If it's a single object, flatten it
    return this.flattenObject(obj);
  }

  private flattenObject(obj: any, prefix: string = ''): any {
    const flattened: any = {};

    for (const key in obj) {
      const value = obj[key];
      const newKey = prefix ? `${prefix}.${key}` : key;

      if (value === null || value === undefined) {
        flattened[newKey] = '';
      } else if (Array.isArray(value)) {
        // Convert arrays to JSON string for readability
        flattened[newKey] = JSON.stringify(value, null, 2);
      } else if (typeof value === 'object' && Object.keys(value).length < 5) {
        // Flatten small objects (< 5 keys)
        Object.assign(flattened, this.flattenObject(value, newKey));
      } else if (typeof value === 'object') {
        // Large objects as JSON string
        flattened[newKey] = JSON.stringify(value, null, 2);
      } else {
        flattened[newKey] = value;
      }
    }

    return flattened;
  }

  async validate(config: Record<string, any>): Promise<boolean> {
    return true; // No required config
  }

  getSchema(): any {
    return {
      type: 'object',
      properties: {
        filename: {
          type: 'string',
          description: 'Output filename',
          default: 'export.xlsx',
        },
        sheetName: {
          type: 'string',
          description: 'Sheet name',
          default: 'Sheet1',
        },
        outputPath: {
          type: 'string',
          description: 'Output directory path',
          default: './exports',
        },
      },
    };
  }
}
