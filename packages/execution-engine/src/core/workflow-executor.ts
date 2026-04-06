import { PrismaClient } from '@prisma/client';
import {
  ExecutionStatus,
  NodeExecutionStatus,
  NodeExecutionResult,
  ExecutionContext,
  logger,
  ExecutionError,
  TimeoutError,
} from '@workflow/shared';
import { NodeRegistry } from './node-registry';

const prisma = new PrismaClient();

export class WorkflowExecutor {
  private nodeRegistry: NodeRegistry;

  constructor(nodeRegistry?: NodeRegistry) {
    this.nodeRegistry = nodeRegistry || new NodeRegistry();
  }

  async execute(executionId: string): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Get execution record
      const execution = await prisma.execution.findUnique({
        where: { id: executionId },
        include: {
          workflow: true,
        },
      });

      if (!execution) {
        throw new Error(`Execution ${executionId} not found`);
      }

      logger.info('Starting workflow execution', {
        executionId,
        workflowId: execution.workflowId,
      });

      // Update status to running
      await prisma.execution.update({
        where: { id: executionId },
        data: { status: ExecutionStatus.RUNNING },
      });

      // Parse workflow
      const workflow = execution.workflow;
      const nodes = workflow.nodes as any[];
      const edges = workflow.edges as any[];

      // Build execution order (topological sort)
      const executionOrder = this.buildExecutionOrder(nodes, edges);

      // Execute nodes in order
      const nodeResults: NodeExecutionResult[] = [];
      let workflowOutput: any = {};

      for (const nodeId of executionOrder) {
        const node = nodes.find((n) => n.id === nodeId);
        if (!node) continue;

        // Get input from connected nodes
        const nodeInput = this.getNodeInput(nodeId, edges, workflowOutput, execution.input);

        const nodeResult = await this.executeNode(
          node,
          execution,
          nodeInput
        );

        nodeResults.push(nodeResult);

        if (nodeResult.status === NodeExecutionStatus.FAILED) {
          // Node failed, stop execution
          throw new ExecutionError(
            `Node ${node.data.label} failed: ${nodeResult.error}`,
            nodeId
          );
        }

        // Store node output for next nodes
        workflowOutput[nodeId] = nodeResult.output;
      }

      // Execution successful
      const duration = Date.now() - startTime;

      await prisma.execution.update({
        where: { id: executionId },
        data: {
          status: ExecutionStatus.SUCCESS,
          completedAt: new Date(),
          output: workflowOutput,
          nodeExecutions: nodeResults as any,
          duration,
        },
      });

      logger.info('Workflow execution completed', {
        executionId,
        duration,
        status: 'success',
      });
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Workflow execution failed', {
        executionId,
        error: error.message,
        stack: error.stack,
      });

      await prisma.execution.update({
        where: { id: executionId },
        data: {
          status: ExecutionStatus.FAILED,
          completedAt: new Date(),
          error: error.message,
          duration,
        },
      });

      throw error;
    }
  }

  private async executeNode(
    node: any,
    execution: any,
    previousOutputs: any
  ): Promise<NodeExecutionResult> {
    const startTime = Date.now();

    try {
      // Get node type from either node.type or node.data.nodeType
      const nodeType = node.data?.nodeType || node.type;
      
      logger.info('Executing node', {
        nodeId: node.id,
        nodeType: nodeType,
        executionId: execution.id,
      });

      // Get node implementation
      const nodeImpl = this.nodeRegistry.getNode(nodeType);

      if (!nodeImpl) {
        throw new Error(`Node type ${nodeType} not found`);
      }

      // Prepare execution context
      const context: any = {
        nodeId: node.id,
        executionId: execution.id,
        workflowId: execution.workflowId,
        input: previousOutputs,
        config: node.data.config || {},
        variables: {},
        logger,
      };

      // Execute node with timeout
      const timeout = node.data.config?.timeout || 30000;
      const result = await this.executeWithTimeout(
        () => nodeImpl.execute(context),
        timeout
      );

      const duration = Date.now() - startTime;

      return {
        nodeId: node.id,
        status: result.success
          ? NodeExecutionStatus.SUCCESS
          : NodeExecutionStatus.FAILED,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        input: context.input,
        output: result.output,
        error: result.error,
        retryCount: 0,
        duration,
        logs: result.logs || [],
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      return {
        nodeId: node.id,
        status: NodeExecutionStatus.FAILED,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        input: previousOutputs,
        error: error.message,
        retryCount: 0,
        duration,
        logs: [],
      };
    }
  }

  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeout: number
  ): Promise<T> {
    return Promise.race([
      fn(),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new TimeoutError()), timeout)
      ),
    ]);
  }

  private buildExecutionOrder(nodes: any[], edges: any[]): string[] {
    // Simple topological sort
    const graph = new Map<string, string[]>();
    const inDegree = new Map<string, number>();

    // Initialize
    for (const node of nodes) {
      graph.set(node.id, []);
      inDegree.set(node.id, 0);
    }

    // Build graph
    for (const edge of edges) {
      graph.get(edge.source)?.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    }

    // Find nodes with no dependencies
    const queue: string[] = [];
    for (const [nodeId, degree] of inDegree.entries()) {
      if (degree === 0) {
        queue.push(nodeId);
      }
    }

    // Process queue
    const result: string[] = [];
    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      result.push(nodeId);

      for (const neighbor of graph.get(nodeId) || []) {
        const newDegree = (inDegree.get(neighbor) || 0) - 1;
        inDegree.set(neighbor, newDegree);

        if (newDegree === 0) {
          queue.push(neighbor);
        }
      }
    }

    // Check for cycles
    if (result.length !== nodes.length) {
      throw new Error('Workflow contains cycles');
    }

    return result;
  }

  private getNodeInput(
    nodeId: string,
    edges: any[],
    workflowOutput: any,
    executionInput: any
  ): any {
    // Find all edges that connect to this node
    const incomingEdges = edges.filter((edge) => edge.target === nodeId);

    // If no incoming edges, this is a start node - use execution input
    if (incomingEdges.length === 0) {
      return executionInput || {};
    }

    // If single incoming edge, return that node's output directly
    if (incomingEdges.length === 1) {
      const sourceNodeId = incomingEdges[0].source;
      return workflowOutput[sourceNodeId] || {};
    }

    // If multiple incoming edges, merge all outputs
    const mergedInput: any = {};
    for (const edge of incomingEdges) {
      const sourceNodeId = edge.source;
      const sourceOutput = workflowOutput[sourceNodeId];
      if (sourceOutput) {
        Object.assign(mergedInput, sourceOutput);
      }
    }

    return mergedInput;
  }
}
