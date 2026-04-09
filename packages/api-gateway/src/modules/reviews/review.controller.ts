import { Router, Request, Response } from 'express';
import { ReviewService } from './review.service';
import { authGuard } from '../../common/guards/auth.guard';
import { logger } from '@workflow/shared';
import { ReviewQueueFilters, ReviewStatus, ReviewPriority } from './review.types';

const router = Router();
const reviewService = new ReviewService();

// Apply auth guard to all routes
router.use(authGuard);

/**
 * Get review queue
 * GET /api/reviews
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const filters: ReviewQueueFilters = {
      status: req.query.status as ReviewStatus,
      priority: req.query.priority as ReviewPriority,
      assignedTo: req.query.assignedTo as string,
      workflowId: req.query.workflowId as string,
      page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 20,
    };

    const result = await reviewService.getReviewQueue(filters);
    res.json(result);
  } catch (error: any) {
    logger.error('Failed to get review queue', { error: error.message });
    res.status(500).json({ error: 'Failed to get review queue' });
  }
});

/**
 * Get review metrics
 * GET /api/reviews/metrics
 */
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const workflowId = req.query.workflowId as string | undefined;
    const metrics = await reviewService.getReviewMetrics(workflowId);
    res.json(metrics);
  } catch (error: any) {
    logger.error('Failed to get review metrics', { error: error.message });
    res.status(500).json({ error: 'Failed to get review metrics' });
  }
});

/**
 * Get single review task
 * GET /api/reviews/:id
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const task = await reviewService.getTask(id);
    
    if (!task) {
      return res.status(404).json({ error: 'Review task not found' });
    }
    
    res.json(task);
  } catch (error: any) {
    logger.error('Failed to get review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Assign review task
 * POST /api/reviews/:id/assign
 */
router.post('/:id/assign', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    const currentUserId = (req as any).user?.id;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const task = await reviewService.assignReviewTask(id, userId);
    res.json(task);
  } catch (error: any) {
    logger.error('Failed to assign review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Approve review task
 * POST /api/reviews/:id/approve
 */
router.post('/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await reviewService.approveTask(id, userId, notes);
    res.json({ success: true });
  } catch (error: any) {
    logger.error('Failed to approve review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Reject review task
 * POST /api/reviews/:id/reject
 */
router.post('/:id/reject', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!reason) {
      return res.status(400).json({ error: 'reason is required' });
    }

    await reviewService.rejectTask(id, userId, reason);
    res.json({ success: true });
  } catch (error: any) {
    logger.error('Failed to reject review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Edit and approve review task
 * POST /api/reviews/:id/edit-approve
 */
router.post('/:id/edit-approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { editedData, notes } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!editedData) {
      return res.status(400).json({ error: 'editedData is required' });
    }

    await reviewService.editAndApprove(id, userId, editedData, notes);
    res.json({ success: true });
  } catch (error: any) {
    logger.error('Failed to edit and approve review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Escalate review task
 * POST /api/reviews/:id/escalate
 */
router.post('/:id/escalate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({ error: 'reason is required' });
    }

    await reviewService.escalateTask(id, reason);
    res.json({ success: true });
  } catch (error: any) {
    logger.error('Failed to escalate review task', { error: error.message });
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

/**
 * Get review metrics
 * GET /api/reviews/metrics
 */
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const workflowId = req.query.workflowId as string | undefined;
    const metrics = await reviewService.getReviewMetrics(workflowId);
    res.json(metrics);
  } catch (error: any) {
    logger.error('Failed to get review metrics', { error: error.message });
    res.status(500).json({ error: 'Failed to get review metrics' });
  }
});

export default router;
