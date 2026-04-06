import api from './api';

export const workflowService = {
  async getAll() {
    const response = await api.get('/workflows');
    return response.data;
  },

  async getOne(id: string) {
    const response = await api.get(`/workflows/${id}`);
    return response.data;
  },

  async create(data: any) {
    const response = await api.post('/workflows', data);
    return response.data;
  },

  async update(id: string, data: any) {
    const response = await api.put(`/workflows/${id}`, data);
    return response.data;
  },

  async delete(id: string) {
    await api.delete(`/workflows/${id}`);
  },
};
