import {
  INode,
  NodeType,
  NodeCategory,
  NodeExecutionContext,
  NodeExecutionOutput,
} from '@workflow/shared';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import fs from 'fs';

export class AIExtractionNode implements INode {
  type = NodeType.AI_EXTRACTION;
  category = NodeCategory.PROCESSING;

  private openai?: OpenAI;
  private anthropic?: Anthropic;

  constructor() {
    // Don't initialize here - do it lazily when needed
  }

  private getAnthropicClient(): Anthropic {
    if (!this.anthropic && process.env.ANTHROPIC_API_KEY) {
      this.anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    }
    if (!this.anthropic) {
      throw new Error('Anthropic API key not configured');
    }
    return this.anthropic;
  }

  private getOpenAIClient(): OpenAI {
    if (!this.openai && process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }
    if (!this.openai) {
      throw new Error('OpenAI API key not configured');
    }
    return this.openai;
  }

  async execute(context: NodeExecutionContext): Promise<NodeExecutionOutput> {
    try {
      const { config, input } = context;
      
      // Check if agent is configured
      const agentId = config.agentId;
      
      if (agentId) {
        // Use custom agent
        return await this.executeWithAgent(context, agentId);
      } else {
        // Fallback to default AI extraction
        return await this.executeDefault(context);
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        logs: [`Error during AI extraction: ${error.message}`],
      };
    }
  }

  private async executeWithAgent(context: NodeExecutionContext, agentId: string): Promise<NodeExecutionOutput> {
    const { input } = context;
    
    // Get file from previous node
    const fileData = this.getFileFromInput(input);
    if (!fileData) {
      return {
        success: false,
        error: 'No file data found in input',
      };
    }

    // Extract text from file
    const text = await this.extractText(fileData);

    context.logger.info('Using custom agent for extraction', {
      agentId,
      textLength: text.length,
    });

    // Get agent configuration from database
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      
      const agent = await prisma.agent.findUnique({
        where: { id: agentId },
        include: {
          documents: {
            include: {
              file: true,
            },
          },
        },
      });

      if (!agent) {
        throw new Error(`Agent ${agentId} not found`);
      }

      // Build context from agent documents
      let documentContext = '';
      if (agent.documents && agent.documents.length > 0) {
        documentContext = '\n\nContext from knowledge base:\n';
        agent.documents.forEach((doc: any, index: number) => {
          documentContext += `\n[Document ${index + 1}: ${doc.file.originalName}]\n${doc.content.substring(0, 2000)}\n`;
        });
      }

      // Call Anthropic directly with agent's configuration
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY || '',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: agent.model,
          max_tokens: 4096,
          temperature: agent.temperature,
          system: agent.systemPrompt + documentContext,
          messages: [
            {
              role: 'user',
              content: `Extract structured information from this document:\n\n${text.substring(0, 10000)}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        const error: any = await response.json();
        throw new Error(`Anthropic API error: ${error.error?.message || error.message || 'Unknown error'}`);
      }

      const data: any = await response.json();
      const assistantMessage = data.content?.[0]?.text || 'No response';
      
      // Try to parse JSON from response
      let extractedData: any;
      try {
        const jsonMatch = assistantMessage.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          extractedData = JSON.parse(jsonMatch[0]);
        } else {
          extractedData = { text: assistantMessage };
        }
      } catch {
        extractedData = { text: assistantMessage };
      }

      await prisma.$disconnect();

      return {
        success: true,
        output: {
          extractedData,
          originalText: text,
          agentId,
          agentName: agent.name,
        },
        logs: [
          `Used custom agent: ${agent.name}`,
          `Agent model: ${agent.model}`,
          `Knowledge base: ${agent.documents.length} documents`,
          `Extracted text (${text.length} characters)`,
          `Agent response: ${assistantMessage.substring(0, 100)}...`,
        ],
      };
    } catch (error: any) {
      context.logger.error('Agent extraction failed', { error: error.message, agentId });
      throw error;
    }
  }

  private async executeDefault(context: NodeExecutionContext): Promise<NodeExecutionOutput> {
    try {
      const { config, input } = context;
      
      // Check for file in execution input first (from manual execution)
      let filePath = input?.filePath || config.filePath;
      let fileContent = input?.fileContent;
      let fileName = input?.fileName;
      let mimeType = input?.mimeType;

      // Default to Anthropic with Claude Sonnet 4.6
      const provider = config.provider || 'anthropic';
      const prompt = config.prompt || 'Extract all relevant information from this document.';
      const model = config.model || (provider === 'anthropic' ? 'claude-sonnet-4-6' : 'gpt-4');

      // Get file from previous node
      const fileData = this.getFileFromInput(input);
      if (!fileData) {
        return {
          success: false,
          error: 'No file data found in input',
        };
      }

      // Extract text from file
      const text = await this.extractText(fileData);

      context.logger.info('Extracted text from file', {
        textLength: text.length,
        provider,
      });

      // Use AI to extract structured data
      let extractedData: any;

      if (provider === 'openai') {
        extractedData = await this.extractWithOpenAI(text, prompt, model);
      } else if (provider === 'anthropic') {
        extractedData = await this.extractWithAnthropic(text, prompt, model);
      } else {
        return {
          success: false,
          error: `Provider ${provider} not configured or not supported`,
        };
      }

      return {
        success: true,
        output: {
          extractedData,
          originalText: text,
          provider,
          model,
        },
        logs: [
          `Extracted text (${text.length} characters)`,
          `Used ${provider} with model ${model}`,
          `Extracted data: ${JSON.stringify(extractedData).substring(0, 100)}...`,
        ],
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        logs: [`Error during AI extraction: ${error.message}`],
      };
    }
  }

  private async extractText(fileData: any): Promise<string> {
    const { mimeType, content, path: filePath } = fileData;

    if (mimeType === 'application/pdf') {
      // Extract from PDF
      const buffer = Buffer.from(content, 'base64');
      const data = await pdfParse(buffer);
      return data.text;
    } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      // Extract from DOCX
      const buffer = Buffer.from(content, 'base64');
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } else if (mimeType === 'text/plain' || mimeType === 'text/csv') {
      // Plain text
      return Buffer.from(content, 'base64').toString('utf-8');
    } else if (filePath && fs.existsSync(filePath)) {
      // Read from file path
      return fs.readFileSync(filePath, 'utf-8');
    } else {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }
  }

  private async extractWithOpenAI(
    text: string,
    prompt: string,
    model: string
  ): Promise<any> {
    const client = this.getOpenAIClient();
    const response = await client.chat.completions.create({
      model,
      messages: [
        {
          role: 'system',
          content: 'You are a data extraction assistant. Extract structured data from documents and return it as JSON.',
        },
        {
          role: 'user',
          content: `${prompt}\n\nDocument:\n${text}\n\nReturn the extracted data as valid JSON.`,
        },
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content || '{}';
    return JSON.parse(content);
  }

  private async extractWithAnthropic(
    text: string,
    prompt: string,
    model: string
  ): Promise<any> {
    try {
      console.log('extractWithAnthropic called');
      console.log('ANTHROPIC_API_KEY exists:', !!process.env.ANTHROPIC_API_KEY);
      const client: any = this.getAnthropicClient();
      console.log('Client obtained:', !!client);
      console.log('Client.messages exists:', !!client?.messages);
      const response = await client.messages.create({
        model: model || 'claude-3-sonnet-20240229',
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: `${prompt}\n\nDocument:\n${text}\n\nReturn the extracted data as valid JSON.`,
          },
        ],
      });

      const content = response.content?.[0];
      if (content && content.type === 'text') {
        // Try to parse JSON from response
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
        return { text: content.text };
      }

      return {};
    } catch (error: any) {
      throw new Error(`Anthropic API error: ${error.message}`);
    }
  }

  private getFileFromInput(input: any): any {
    // Check if input has file data directly
    if (input.fileId || input.content) {
      return input;
    }

    // Check if input is from previous nodes
    for (const key in input) {
      const value = input[key];
      if (value && (value.fileId || value.content)) {
        return value;
      }
    }

    return null;
  }

  async validate(config: Record<string, any>): Promise<boolean> {
    const provider = config.provider || 'anthropic';
    if (provider === 'openai' && !process.env.OPENAI_API_KEY) {
      return false;
    }
    if (provider === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
      return false;
    }
    return true;
  }

  getSchema(): any {
    return {
      type: 'object',
      properties: {
        provider: {
          type: 'string',
          enum: ['openai', 'anthropic'],
          default: 'anthropic',
        },
        model: {
          type: 'string',
          description: 'AI model to use',
        },
        prompt: {
          type: 'string',
          description: 'Extraction prompt',
        },
      },
    };
  }
}

