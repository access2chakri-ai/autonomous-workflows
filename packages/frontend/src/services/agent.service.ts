import api from './api';

export interface Agent {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  model: string;
  temperature: number;
  workspaceId: string;
  createdBy: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  documents?: any[];
  _count?: {
    documents: number;
    conversations: number;
  };
}

export interface CreateAgentDto {
  name: string;
  description?: string;
  systemPrompt: string;
  model?: string;
  temperature?: number;
}

export interface ChatMessage {
  message: string;
  conversationId?: string;
}

export interface ChatResponse {
  conversationId: string;
  message: string;
  usage?: any;
}

class AgentService {
  async create(data: CreateAgentDto): Promise<Agent> {
    const response = await api.post('/agents', data);
    return response.data;
  }

  async getAll(): Promise<Agent[]> {
    const response = await api.get('/agents');
    return response.data;
  }

  async getOne(id: string): Promise<Agent> {
    const response = await api.get(`/agents/${id}`);
    return response.data;
  }

  async update(id: string, data: Partial<CreateAgentDto>): Promise<Agent> {
    const response = await api.put(`/agents/${id}`, data);
    return response.data;
  }

  async delete(id: string): Promise<void> {
    await api.delete(`/agents/${id}`);
  }

  async uploadDocument(agentId: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post(`/agents/${agentId}/documents`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async chat(agentId: string, data: ChatMessage): Promise<ChatResponse> {
    const response = await api.post(`/agents/${agentId}/chat`, data);
    return response.data;
  }

  async getConversations(agentId: string): Promise<any[]> {
    const response = await api.get(`/agents/${agentId}/conversations`);
    return response.data;
  }

  async getConversation(conversationId: string): Promise<any> {
    const response = await api.get(`/agents/conversations/${conversationId}`);
    return response.data;
  }
}

export const agentService = new AgentService();
