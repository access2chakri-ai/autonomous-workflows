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
import { ReviewService, ReviewPriority } from '@workflow/api-gateway/src/modules/reviews';
import { SchemaService, SchemaValidator, ConfidenceScorer } from '@workflow/api-gateway/src/modules/schemas';

const prisma = new PrismaClient();

export class WorkflowExecutor {
  private nodeRegistry: NodeRegistry;
  private reviewService: ReviewService;
  private schemaService: SchemaService;
  private schemaValidator: SchemaValidator;
  private confidenceScorer: ConfidenceScorer;

  constructor(nodeRegistry?: NodeRegistry) {
    this.nodeRegistry = nodeRegistry || new NodeRegistry();
    this.reviewService = new ReviewService();
    this.schemaService = new SchemaService();
    this.schemaValidator = new SchemaValidator();
    this.confidenceScorer = new ConfidenceScorer();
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

        // Check if this node requires validation and review routing
        await this.checkAndRouteToReview(node, nodeResult, execution, workflowOutput);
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

  /**
   * Check if node output requires validation and route to review if needed
   * This implements the validation hook in the BullMQ execution flow
   * 
   * @param node - The executed node
   * @param nodeResult - The result of node execution
   * @param execution - The execution record
   * @param workflowOutput - The accumulated workflow output
   */
  private async checkAndRouteToReview(
    node: any,
    nodeResult: NodeExecutionResult,
    execution: any,
    workflowOutput: any
  ): Promise<void> {
    // Only check nodes that are configured for validation
    // This includes AI extraction nodes and nodes with schema validation enabled
    const nodeType = node.data?.nodeType || node.type;
    const shouldValidate = 
      nodeType === 'ai-extraction' || 
      nodeType === 'schema-validator' ||
      node.data?.config?.enableValidation === true;

    if (!shouldValidate || !nodeResult.output) {
      return;
    }

    try {
      // Get schema ID from workflow or node configuration
      const schemaId = execution.workflow.schemaId || node.data?.config?.schemaId;
      
      if (!schemaId) {
        // No schema configured, skip validation
        return;
      }

      // Fetch schema directly from SchemaService
      const schema = await this.schemaService.findOne(schemaId, execution.workflow.workspaceId);

      // Perform validation using SchemaValidator
      const validationResult = this.schemaValidator.validate(nodeResult.output, schema as any);
      
      // Check confidence scores if available
      let confidenceCheckResult: any = null;
      if (nodeResult.output.confidenceScores || nodeResult.output._confidence) {
        const confidenceScores = nodeResult.output.confidenceScores || nodeResult.output._confidence;
        confidenceCheckResult = this.confidenceScorer.checkThresholds(confidenceScores, schema as any);
      }

      // Determine if review is required
      const validationFailed = !validationResult.valid;
      const confidenceLow = confidenceCheckResult && !confidenceCheckResult.passed;
      const requiresReview = validationFailed || confidenceLow;

      if (requiresReview) {
        logger.info('Output requires review, routing to review queue', {
          executionId: execution.id,
          nodeId: node.id,
          validationFailed,
          confidenceLow,
        });

        // Create review task directly via ReviewService
        const reviewTask = await this.reviewService.createReviewTask({
          executionId: execution.id,
          workflowId: execution.workflowId,
          priority: ReviewPriority.MEDIUM,
          sourceData: nodeResult.input,
          extractedData: nodeResult.output,
          confidenceScores: confidenceCheckResult?.scores || {},
          validationErrors: validationResult.errors || [],
        });

        // Update execution status to indicate it's waiting for review
        await prisma.execution.update({
          where: { id: execution.id },
          data: {
            status: ExecutionStatus.PENDING,
            requiresReview: true,
            validationResult: validationResult as any,
            confidenceScores: confidenceCheckResult?.scores as any,
          },
        });

        // Wait for review to complete
        await this.waitForReview(reviewTask.id, execution.id);

        // After review is complete, get the approved data
        const approvedData = await this.getApprovedData(reviewTask.id);
        
        // Update node output with approved data
        nodeResult.output = approvedData;
        workflowOutput[node.id] = approvedData;

        logger.info('Review completed, resuming execution', {
          executionId: execution.id,
          reviewTaskId: reviewTask.id,
        });
      }
    } catch (error: any) {
      logger.error('Error during validation and review routing', {
        executionId: execution.id,
        nodeId: node.id,
        error: error.message,
      });
      // Don't fail the execution, just log the error
      // The workflow will continue without validation
    }
  }

  /**
   * Wait for review to complete by polling the review task status
   * This pauses execution until the review is approved or rejected
   */
  private async waitForReview(reviewTaskId: string, executionId: string): Promise<void> {
    const pollInterval = 5000; // 5 seconds
    const maxWaitTime = 24 * 60 * 60 * 1000; // 24 hours
    const startTime = Date.now();

    logger.info('Waiting for review to complete', {
      reviewTaskId,
      executionId,
    });

    while (true) {
      // Check if we've exceeded max wait time
      if (Date.now() - startTime > maxWaitTime) {
        throw new Error('Review timeout: exceeded maximum wait time of 24 hours');
      }

      try {
        // Poll review task status directly from database
        const reviewTask = await prisma.reviewTask.findUnique({
          where: { id: reviewTaskId },
        });

        if (!reviewTask) {
          throw new Error(`Review task ${reviewTaskId} not found`);
        }

        if (reviewTask.status === 'approved') {
          logger.info('Review approved', { reviewTaskId, executionId });
          return;
        }

        if (reviewTask.status === 'rejected') {
          logger.info('Review rejected', { reviewTaskId, executionId });
          throw new Error(`Review rejected: ${reviewTask.reviewNotes || 'No reason provided'}`);
        }

        // If still pending or in progress, wait and poll again
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      } catch (error: any) {
        if (error.message.startsWith('Review rejected') || error.message.startsWith('Review task')) {
          throw error;
        }
        logger.error('Error polling review task', {
          reviewTaskId,
          error: error.message,
        });
        // Continue polling even if there's an error
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }
  }

  /**
   * Get approved data from review task
   */
  private async getApprovedData(reviewTaskId: string): Promise<any> {
    try {
      const reviewTask = await prisma.reviewTask.findUnique({
        where: { id: reviewTaskId },
      });

      if (!reviewTask) {
        throw new Error(`Review task ${reviewTaskId} not found`);
      }

      // If data was edited during review, use edited data
      // Otherwise use the original extracted data
      return reviewTask.editedData || reviewTask.extractedData;
    } catch (error: any) {
      logger.error('Failed to get approved data', { error: error.message });
      throw new Error('Failed to get approved data from review task');
    }
  }
}
