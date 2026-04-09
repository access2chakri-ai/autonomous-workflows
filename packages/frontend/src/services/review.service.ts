import api from './api';

export interface ReviewTask {
  id: string;
  executionId: string;
  workflowId: string;
  workflow?: {
    id: string;
    name: string;
  };
  status: 'pending' | 'in_progress' | 'approved' | 'rejected' | 'escalated';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedTo?: string;
  assignedUser?: {
    id: string;
    name: string;
  };
  sourceData: any;
  extractedData: any;
  confidenceScores: any;
  validationErrors?: any[];
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ReviewQueueFilters {
  status?: string;
  priority?: string;
  assignedTo?: string;
  workflowId?: string;
  page?: number;
  limit?: number;
}

export interface ReviewMetrics {
  pendingCount: number;
  averageReviewTime: number;
  approvalRate: number;
  rejectionRate: number;
  escalationRate: number;
}

export interface ReviewQueueResponse {
  tasks: ReviewTask[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

class ReviewService {
  async getReviewQueue(filters: ReviewQueueFilters = {}): Promise<ReviewQueueResponse> {
    const params = new URLSearchParams();
    
    if (filters.status) params.append('status', filters.status);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.assignedTo) params.append('assignedTo', filters.assignedTo);
    if (filters.workflowId) params.append('workflowId', filters.workflowId);
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());

    const response = await api.get(`/reviews?${params.toString()}`);
    return response.data;
  }

  async getTask(taskId: string): Promise<ReviewTask> {
    const response = await api.get(`/reviews/${taskId}`);
    return response.data;
  }

  async getMetrics(workflowId?: string): Promise<ReviewMetrics> {
    const params = workflowId ? `?workflowId=${workflowId}` : '';
    const response = await api.get(`/reviews/metrics${params}`);
    return response.data;
  }

  async assignTask(taskId: string, userId: string): Promise<ReviewTask> {
    const response = await api.post(`/reviews/${taskId}/assign`, { userId });
    return response.data;
  }

  async approveTask(taskId: string, notes?: string): Promise<void> {
    await api.post(`/reviews/${taskId}/approve`, { notes });
  }

  async rejectTask(taskId: string, reason: string): Promise<void> {
    await api.post(`/reviews/${taskId}/reject`, { reason });
  }

  async editAndApprove(taskId: string, editedData: any, notes?: string): Promise<void> {
    await api.post(`/reviews/${taskId}/edit-approve`, { editedData, notes });
  }

  async escalateTask(taskId: string, reason: string): Promise<void> {
    await api.post(`/reviews/${taskId}/escalate`, { reason });
  }
}

export const reviewService = new ReviewService();
