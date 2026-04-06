import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Plus, MessageSquare, Settings, Trash2, Play } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { agentService, Agent } from '../services/agent.service';

export function Agents() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAgents();
  }, []);

  const loadAgents = async () => {
    try {
      const data = await agentService.getAll();
      setAgents(data);
    } catch (error) {
      console.error('Failed to load agents', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this agent?')) return;

    try {
      await agentService.delete(id);
      setAgents(agents.filter(a => a.id !== id));
    } catch (error) {
      console.error('Failed to delete agent', error);
      alert('Failed to delete agent');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Custom AI Agents</h1>
              <p className="text-gray-600 mt-1">Create and manage your AI assistants</p>
            </div>
            <Button
              icon={<Plus size={20} />}
              onClick={() => navigate('/agents/new')}
            >
              Create Agent
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading agents...</p>
          </div>
        ) : agents.length === 0 ? (
          <Card className="text-center py-16">
            <Bot className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              No agents yet
            </h3>
            <p className="text-gray-600 mb-6">
              Create your first custom AI agent to get started
            </p>
            <Button
              icon={<Plus size={20} />}
              onClick={() => navigate('/agents/new')}
            >
              Create Your First Agent
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {agents.map((agent, index) => (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card hover className="h-full">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                      <Bot className="text-white" size={24} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(`/agents/${agent.id}/edit`)}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <Settings size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(agent.id)}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    {agent.name}
                  </h3>
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                    {agent.description || 'No description'}
                  </p>

                  <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                      {agent.model}
                    </span>
                    <span>{agent._count?.documents || 0} docs</span>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<MessageSquare size={14} />}
                      onClick={() => navigate(`/chat/${agent.id}`)}
                      className="flex-1"
                    >
                      Chat
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Play size={14} />}
                      onClick={() => navigate(`/agents/${agent.id}/test`)}
                      className="flex-1"
                    >
                      Test
                    </Button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
