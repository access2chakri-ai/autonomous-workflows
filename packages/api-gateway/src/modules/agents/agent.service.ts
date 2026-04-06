import { prisma } from '../../config/database';
import { NotFoundError, logger } from '@workflow/shared';
import fs from 'fs';
import path from 'path';

export class AgentService {
  async create(userId: string, workspaceId: string, data: any) {
    const agent = await prisma.agent.create({
      data: {
        name: data.name,
        description: data.description,
        systemPrompt: data.systemPrompt,
        model: data.model || 'claude-sonnet-4-6',
        temperature: data.temperature || 0.7,
        workspaceId,
        createdBy: userId,
        settings: data.settings || {},
      },
    });

    logger.info('Agent created', { agentId: agent.id, name: agent.name });
    return agent;
  }

  async findAll(workspaceId: string) {
    const agents = await prisma.agent.findMany({
      where: { workspaceId, isActive: true },
      include: {
        documents: {
          include: {
            file: true,
          },
        },
        _count: {
          select: {
            documents: true,
            conversations: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return agents;
  }

  async findOne(id: string, workspaceId: string) {
    const agent = await prisma.agent.findFirst({
      where: { id, workspaceId, isActive: true },
      include: {
        documents: {
          include: {
            file: true,
          },
        },
      },
    });

    if (!agent) {
      throw new NotFoundError('Agent', id);
    }

    return agent;
  }

  async update(id: string, workspaceId: string, data: any) {
    const agent = await this.findOne(id, workspaceId);

    const updated = await prisma.agent.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        systemPrompt: data.systemPrompt,
        model: data.model,
        temperature: data.temperature,
        settings: data.settings,
      },
    });

    logger.info('Agent updated', { agentId: id });
    return updated;
  }

  async delete(id: string, workspaceId: string) {
    await this.findOne(id, workspaceId);

    await prisma.agent.update({
      where: { id },
      data: { isActive: false },
    });

    logger.info('Agent deleted', { agentId: id });
  }

  async addDocument(agentId: string, workspaceId: string, fileId: string, content: string) {
    await this.findOne(agentId, workspaceId);

    const document = await prisma.agentDocument.create({
      data: {
        agentId,
        fileId,
        content,
        metadata: {},
      },
    });

    logger.info('Document added to agent', { agentId, fileId });
    return document;
  }

  async chat(agentId: string, workspaceId: string, userId: string, message: string, conversationId?: string) {
    const agent = await this.findOne(agentId, workspaceId);

    // Get or create conversation
    let conversation;
    if (conversationId) {
      conversation = await prisma.conversation.findFirst({
        where: { id: conversationId, agentId, userId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 20, // Last 20 messages for context
          },
        },
      });
    }

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          agentId,
          userId,
          title: message.substring(0, 100),
        },
        include: {
          messages: true,
        },
      });
    }

    // Save user message
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: message,
      },
    });

    // Get agent documents for context
    const documents = await prisma.agentDocument.findMany({
      where: { agentId },
      include: { file: true },
    });

    // Build context from documents
    let documentContext = '';
    if (documents.length > 0) {
      documentContext = '\n\nContext from uploaded documents:\n';
      documents.forEach((doc, index) => {
        documentContext += `\n[Document ${index + 1}: ${doc.file.originalName}]\n${doc.content.substring(0, 2000)}\n`;
      });
    }

    // Build conversation history
    const conversationHistory = conversation.messages.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    }));

    // Add current message
    conversationHistory.push({
      role: 'user',
      content: message,
    });

    // Call Claude API
    try {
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
          messages: conversationHistory,
        }),
      });

      if (!response.ok) {
        const error: any = await response.json();
        const errorMsg = error.error?.message || error.message || JSON.stringify(error);
        const errorType = error.error?.type || error.type || 'unknown_error';
        
        logger.error('Anthropic API error', { 
          status: response.status,
          errorType: errorType,
          message: errorMsg,
          model: agent.model,
          fullError: error
        });
        
        throw new Error(
          `Anthropic request failed for model ${agent.model}: ${errorMsg} (${errorType})`
        );
      }

      const data: any = await response.json();
      const assistantMessage = data.content?.[0]?.text || 'No response';

      // Save assistant message
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: assistantMessage,
        },
      });

      logger.info('Chat message processed', {
        agentId,
        conversationId: conversation.id,
        messageLength: assistantMessage.length,
      });

      return {
        conversationId: conversation.id,
        message: assistantMessage,
        usage: data.usage,
      };
    } catch (error: any) {
      logger.error('Chat error', { error: error.message, agentId });
      throw new Error(`AI Error: ${error.message}`);
    }
  }

  async getConversations(agentId: string, workspaceId: string, userId: string) {
    await this.findOne(agentId, workspaceId);

    const conversations = await prisma.conversation.findMany({
      where: { agentId, userId },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return conversations;
  }

  async getConversation(conversationId: string, userId: string) {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        agent: true,
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundError('Conversation', conversationId);
    }

    return conversation;
  }
}
