import api from './api';

export const executionService = {
  async getAll(params?: any) {
    const response = await api.get('/executions', { params });
    return response.data;
  },

  async getOne(id: string) {
    const response = await api.get(`/executions/${id}`);
    return response.data;
  },

  async start(data: { workflowId: string; input?: any }) {
    const response = await api.post('/executions', data);
    return response.data;
  },

  async cancel(id: string) {
    await api.post(`/executions/${id}/cancel`);
  },

  async getStats() {
    const response = await api.get('/executions/stats');
    return response.data;
  },
};
