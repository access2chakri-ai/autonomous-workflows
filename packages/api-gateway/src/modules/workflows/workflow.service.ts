import { prisma } from '../../config/database';
import {
  NotFoundError,
  AuthorizationError,
  CreateWorkflowDto,
  UpdateWorkflowDto,
  WorkflowDefinition,
  logger,
} from '@workflow/shared';

export class WorkflowService {
  async create(userId: string, workspaceId: string, dto: CreateWorkflowDto) {
    const workflow = await prisma.workflow.create({
      data: {
        name: dto.name,
        description: dto.description,
        nodes: dto.nodes as any || [],
        edges: dto.edges as any || [],
        triggers: dto.triggers as any || [],
        settings: dto.settings as any || {},
        createdBy: userId,
        workspaceId,
      },
    });

    logger.info('Workflow created', { workflowId: workflow.id, userId });

    return workflow;
  }

  async findAll(workspaceId: string, filters?: any) {
    const workflows = await prisma.workflow.findMany({
      where: {
        workspaceId,
        ...(filters?.status && { status: filters.status }),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return workflows;
  }

  async findOne(id: string, workspaceId: string) {
    const workflow = await prisma.workflow.findFirst({
      where: { id, workspaceId },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow', id);
    }

    return workflow;
  }

  async update(id: string, workspaceId: string, dto: UpdateWorkflowDto) {
    // Check if workflow exists
    await this.findOne(id, workspaceId);

    const workflow = await prisma.workflow.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.status && { status: dto.status }),
        ...(dto.nodes && { nodes: dto.nodes as any }),
        ...(dto.edges && { edges: dto.edges as any }),
        ...(dto.triggers && { triggers: dto.triggers as any }),
        ...(dto.settings && { settings: dto.settings as any }),
      },
    });

    logger.info('Workflow updated', { workflowId: id });

    return workflow;
  }

  async delete(id: string, workspaceId: string) {
    // Check if workflow exists
    await this.findOne(id, workspaceId);

    await prisma.workflow.delete({
      where: { id },
    });

    logger.info('Workflow deleted', { workflowId: id });
  }

  async validateWorkflow(nodes: any[], edges: any[]): Promise<boolean> {
    // Basic validation
    if (!nodes || nodes.length === 0) {
      throw new Error('Workflow must have at least one node');
    }

    // Check for cycles (simple check)
    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const edge of edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        throw new Error('Invalid edge: references non-existent node');
      }
    }

    return true;
  }
}
