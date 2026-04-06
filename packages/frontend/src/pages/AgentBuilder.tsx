import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Bot, 
  Upload, 
  Settings, 
  MessageSquare, 
  FileText,
  Sparkles,
  Save,
  Play
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { agentService } from '../services/agent.service';

export function AgentBuilder() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [agentName, setAgentName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [model, setModel] = useState('claude-sonnet-4-6');
  const [temperature, setTemperature] = useState(0.7);
  const [documents, setDocuments] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (id && id !== 'new') {
      loadAgent();
    }
  }, [id]);

  const loadAgent = async () => {
    try {
      const agent = await agentService.getOne(id!);
      setAgentName(agent.name);
      setDescription(agent.description || '');
      setSystemPrompt(agent.systemPrompt);
      setModel(agent.model);
      setTemperature(agent.temperature);
    } catch (error) {
      console.error('Failed to load agent', error);
      alert('Failed to load agent');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setDocuments([...documents, ...Array.from(e.target.files)]);
    }
  };

  const handleSave = async () => {
    if (!agentName) {
      alert('Please enter an agent name');
      return;
    }
    
    if (!systemPrompt) {
      alert('Please enter a system prompt - this defines how your AI agent behaves');
      return;
    }

    setLoading(true);
    try {
      let agent;
      if (id && id !== 'new') {
        agent = await agentService.update(id, {
          name: agentName,
          description,
          systemPrompt,
          model,
          temperature,
        });
      } else {
        agent = await agentService.create({
          name: agentName,
          description,
          systemPrompt,
          model,
          temperature,
        });
      }

      // Upload documents
      if (documents.length > 0) {
        setUploading(true);
        for (const doc of documents) {
          await agentService.uploadDocument(agent.id, doc);
        }
        setUploading(false);
      }

      alert('Agent saved successfully!');
      navigate('/agents');
    } catch (error: any) {
      console.error('Failed to save agent', error);
      alert('Failed to save agent: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleTest = () => {
    // TODO: Open test playground
    console.log('Testing agent');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/agents')}
                className="text-gray-600 hover:text-gray-900 transition-colors"
              >
                ← Back
              </button>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <Bot className="text-white" size={20} />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Create Custom AI Agent</h1>
                  <p className="text-sm text-gray-500">Build your own AI assistant with custom knowledge</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" icon={<Play size={16} />} onClick={handleTest}>
                Test Agent
              </Button>
              <Button 
                icon={<Save size={16} />} 
                onClick={handleSave}
                loading={loading || uploading}
              >
                {uploading ? 'Uploading Documents...' : loading ? 'Saving...' : 'Save Agent'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Configuration */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Info */}
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <Settings className="text-blue-600" size={20} />
                <h2 className="text-lg font-semibold text-gray-900">Basic Information</h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Agent Name
                  </label>
                  <input
                    type="text"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="e.g., Document Analyzer, Customer Support Bot"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What does this agent do?"
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                  />
                </div>
              </div>
            </Card>

            {/* System Prompt */}
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <MessageSquare className="text-purple-600" size={20} />
                <h2 className="text-lg font-semibold text-gray-900">Instructions & Behavior</h2>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  System Prompt
                </label>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="Example: You are a professional document analyzer. Extract key information from documents including dates, amounts, names, and summaries. Always provide structured JSON output."
                  rows={8}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all resize-none font-mono text-sm"
                />
                <p className="mt-2 text-xs text-gray-500">
                  ⚠️ Required: This defines how your agent behaves and responds. Be specific about its role, tone, and capabilities.
                </p>
              </div>
            </Card>

            {/* Knowledge Base */}
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <FileText className="text-green-600" size={20} />
                <h2 className="text-lg font-semibold text-gray-900">Knowledge Base</h2>
              </div>
              
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="file-upload"
                    multiple
                    accept=".pdf,.docx,.txt,.md,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="mx-auto text-gray-400 mb-3" size={32} />
                    <p className="text-sm font-medium text-gray-700">
                      Upload documents to give your agent context
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      PDF, DOCX, TXT, MD, CSV up to 50MB
                    </p>
                  </label>
                </div>

                {documents.length > 0 && (
                  <div className="space-y-2">
                    {documents.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <FileText size={16} className="text-gray-400" />
                          <span className="text-sm text-gray-700">{file.name}</span>
                          <span className="text-xs text-gray-500">
                            {(file.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <button
                          onClick={() => setDocuments(documents.filter((_, i) => i !== index))}
                          className="text-red-600 hover:text-red-700 text-sm"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right Column - Settings */}
          <div className="space-y-6">
            {/* Model Settings */}
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="text-yellow-600" size={20} />
                <h2 className="text-lg font-semibold text-gray-900">Model Settings</h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    AI Model
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  >
                    <option value="claude-sonnet-4-6">Claude Sonnet 4.6 (Recommended - Best balance)</option>
                    <option value="claude-haiku-4-5">Claude Haiku 4.5 (Fastest & most economical)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Temperature: {temperature}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>Precise</span>
                    <span>Creative</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Preview */}
            <Card className="bg-gradient-to-br from-blue-50 to-purple-50 border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <Bot className="text-blue-600" size={20} />
                <h3 className="font-semibold text-gray-900">Agent Preview</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-gray-600">Name:</span>
                  <p className="font-medium text-gray-900">{agentName || 'Untitled Agent'}</p>
                </div>
                <div>
                  <span className="text-gray-600">Model:</span>
                  <p className="font-medium text-gray-900">{model}</p>
                </div>
                <div>
                  <span className="text-gray-600">Documents:</span>
                  <p className="font-medium text-gray-900">{documents.length} files</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
