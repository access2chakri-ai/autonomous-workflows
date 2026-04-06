import { useCallback, useState, useEffect, useRef } from 'react';
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  Connection,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  Panel,
  ReactFlowProvider,
  useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { 
  Bot, 
  FileUp, 
  Database, 
  FileSpreadsheet, 
  Settings, 
  X, 
  Undo2, 
  Redo2, 
  Save,
  Play,
  Trash2,
  Copy,
  Download,
  Upload,
  Cloud,
  HardDrive,
  Server,
  FolderOpen,
} from 'lucide-react';
import { agentService, Agent } from '../../services/agent.service';

const nodeTypes = {
  'file-upload': { 
    label: 'File Upload', 
    color: '#3b82f6', 
    icon: FileUp,
    description: 'Upload files from local or cloud storage',
  },
  'ai-extraction': { 
    label: 'AI Agent', 
    color: '#8b5cf6', 
    icon: Bot,
    description: 'Process with custom AI agent',
  },
  'database-insert': { 
    label: 'Database', 
    color: '#10b981', 
    icon: Database,
    description: 'Save data to database',
  },
  'excel-export': { 
    label: 'Excel Export', 
    color: '#f59e0b', 
    icon: FileSpreadsheet,
    description: 'Export data to Excel',
  },
};

// Data source options for file upload
const dataSourceOptions = [
  { value: 'local', label: 'Local Upload', icon: Upload },
  { value: 'sharepoint', label: 'SharePoint', icon: Cloud },
  { value: 'google-drive', label: 'Google Drive', icon: FolderOpen },
  { value: 'onedrive', label: 'OneDrive', icon: Cloud },
  { value: 'dropbox', label: 'Dropbox', icon: Cloud },
];

// Database destination options
const databaseOptions = [
  { value: 'postgresql', label: 'PostgreSQL', icon: Database },
  { value: 'mysql', label: 'MySQL', icon: Database },
  { value: 'mssql', label: 'SQL Server', icon: Server },
  { value: 'mongodb', label: 'MongoDB', icon: HardDrive },
  { value: 'oracle', label: 'Oracle', icon: Server },
];

interface WorkflowDesignerProps {
  initialNodes?: Node[];
  initialEdges?: Edge[];
  onSave?: (nodes: Node[], edges: Edge[]) => void;
}

interface HistoryState {
  nodes: Node[];
  edges: Edge[];
}

function WorkflowDesignerInner({ initialNodes = [], initialEdges = [], onSave }: WorkflowDesignerProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [showConfig, setShowConfig] = useState(false);
  
  // History for undo/redo
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isUndoRedoAction = useRef(false);

  const reactFlowInstance = useReactFlow();

  useEffect(() => {
    loadAgents();
  }, []);

  const loadAgents = async () => {
    try {
      const data = await agentService.getAll();
      setAgents(data);
    } catch (error) {
      console.error('Failed to load agents', error);
    }
  };

  // Initialize nodes and edges
  useEffect(() => {
    if (initialNodes.length > 0) {
      // Reconstruct node labels with icons
      const nodesWithLabels = initialNodes.map((node) => {
        const nodeType = node.data?.nodeType;
        if (nodeType && nodeTypes[nodeType as keyof typeof nodeTypes]) {
          const nodeInfo = nodeTypes[nodeType as keyof typeof nodeTypes];
          const Icon = nodeInfo.icon;
          return {
            ...node,
            data: {
              ...node.data,
              label: (
                <div className="flex items-center gap-2">
                  <Icon size={16} />
                  <span>{nodeInfo.label}</span>
                </div>
              ),
            },
          };
        }
        return node;
      });
      setNodes(nodesWithLabels);
    }
  }, [initialNodes, setNodes]);

  useEffect(() => {
    if (initialEdges.length > 0) {
      setEdges(initialEdges);
    }
  }, [initialEdges, setEdges]);

  // Save to history whenever nodes or edges change
  useEffect(() => {
    if (isUndoRedoAction.current) {
      isUndoRedoAction.current = false;
      return;
    }

    if (nodes.length === 0 && edges.length === 0) return;

    const newState: HistoryState = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
    };

    // Remove future history if we're not at the end
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newState);

    // Limit history to 50 states
    if (newHistory.length > 50) {
      newHistory.shift();
    } else {
      setHistoryIndex(historyIndex + 1);
    }

    setHistory(newHistory);
  }, [nodes, edges]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      isUndoRedoAction.current = true;
      const prevState = history[historyIndex - 1];
      setNodes(prevState.nodes);
      setEdges(prevState.edges);
      setHistoryIndex(historyIndex - 1);
    }
  }, [historyIndex, history, setNodes, setEdges]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      isUndoRedoAction.current = true;
      const nextState = history[historyIndex + 1];
      setNodes(nextState.nodes);
      setEdges(nextState.edges);
      setHistoryIndex(historyIndex + 1);
    }
  }, [historyIndex, history, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } }, eds)),
    [setEdges]
  );

  const addNode = useCallback((nodeType: string) => {
    const nodeInfo = nodeTypes[nodeType as keyof typeof nodeTypes];
    
    // Calculate position in center of viewport
    const position = reactFlowInstance.project({
      x: window.innerWidth / 2 - 100,
      y: window.innerHeight / 2 - 50,
    });
    
    const newNode: Node = {
      id: `node-${Date.now()}`,
      type: 'default',
      position,
      data: {
        label: nodeInfo.label, // Store just the label text, not the JSX
        nodeType: nodeType,
        config: getDefaultConfig(nodeType),
      },
      style: {
        background: nodeInfo.color,
        color: 'white',
        padding: '12px 16px',
        borderRadius: 8,
        border: '2px solid rgba(255,255,255,0.2)',
        fontSize: 14,
        fontWeight: 500,
        minWidth: 150,
        cursor: 'grab',
      },
    };
    setNodes((nds) => [...nds, newNode]);
  }, [reactFlowInstance, setNodes]);

  const getDefaultConfig = (nodeType: string): any => {
    switch (nodeType) {
      case 'file-upload':
        return { dataSource: 'local', fileTypes: ['pdf', 'docx', 'txt', 'csv'] };
      case 'ai-extraction':
        return { agentId: null, prompt: '' };
      case 'database-insert':
        return { destination: 'postgresql', table: '', connectionString: '' };
      case 'excel-export':
        return { filename: 'export.xlsx', sheetName: 'Sheet1' };
      default:
        return {};
    }
  };

  const onNodeClick = useCallback((event: any, node: Node) => {
    setSelectedNode(node);
    setShowConfig(true);
  }, []);

  const updateNodeConfig = useCallback((nodeId: string, config: any) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === nodeId) {
          return {
            ...node,
            data: {
              ...node.data,
              config: { ...node.data.config, ...config },
            },
          };
        }
        return node;
      })
    );
  }, [setNodes]);

  const deleteNode = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    if (selectedNode?.id === nodeId) {
      setSelectedNode(null);
      setShowConfig(false);
    }
  }, [setNodes, setEdges, selectedNode]);

  const duplicateNode = useCallback((node: Node) => {
    const newNode: Node = {
      ...node,
      id: `node-${Date.now()}`,
      position: {
        x: node.position.x + 50,
        y: node.position.y + 50,
      },
    };
    setNodes((nds) => [...nds, newNode]);
  }, [setNodes]);

  const handleSave = () => {
    if (onSave) {
      onSave(nodes, edges);
    }
  };

  const clearWorkflow = () => {
    if (confirm('Clear entire workflow? This cannot be undone.')) {
      setNodes([]);
      setEdges([]);
      setSelectedNode(null);
      setShowConfig(false);
    }
  };

  // Keyboard shortcuts - moved after all functions are defined
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Delete' && selectedNode) {
        e.preventDefault();
        deleteNode(selectedNode.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, selectedNode]);

  return (
    <div className="h-full flex">
      {/* Left Sidebar - Node Palette */}
      <div className="w-64 bg-white border-r border-gray-200 p-4 overflow-y-auto">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Add Nodes</h3>
        <div className="space-y-2">
          {Object.entries(nodeTypes).map(([key, value]) => {
            const Icon = value.icon;
            return (
              <button
                key={key}
                onClick={() => addNode(key)}
                className="w-full flex items-center gap-3 p-3 rounded-lg border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all text-left group"
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: value.color }}
                >
                  <Icon size={20} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900">{value.label}</div>
                  <div className="text-xs text-gray-500 truncate">{value.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200 space-y-2">
          <button
            onClick={handleSave}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
          >
            <Save size={16} />
            Save Workflow
          </button>
          <button
            onClick={clearWorkflow}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
          >
            <Trash2 size={16} />
            Clear All
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          fitView
          className="bg-gray-50"
          snapToGrid
          snapGrid={[15, 15]}
          defaultEdgeOptions={{
            animated: true,
            style: { stroke: '#94a3b8', strokeWidth: 2 },
          }}
        >
          <Controls className="bg-white border border-gray-200 rounded-lg" />
          <MiniMap
            className="bg-white border border-gray-200 rounded-lg"
            nodeColor={(node) => {
              const nodeType = node.data.nodeType;
              return nodeTypes[nodeType as keyof typeof nodeTypes]?.color || '#gray';
            }}
          />
          <Background color="#e5e7eb" gap={16} />
          
          {/* Top Toolbar */}
          <Panel position="top-center" className="flex items-center gap-2">
            <div className="bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-200 flex items-center gap-2">
              <button
                onClick={undo}
                disabled={historyIndex <= 0}
                className="p-2 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 size={16} />
              </button>
              <button
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
                className="p-2 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Redo (Ctrl+Y)"
              >
                <Redo2 size={16} />
              </button>
              <div className="w-px h-6 bg-gray-300 mx-1"></div>
              <span className="text-sm text-gray-600">
                {nodes.length} nodes, {edges.length} connections
              </span>
            </div>
          </Panel>

          {/* Help Panel */}
          <Panel position="top-left" className="bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-200">
            <div className="text-xs text-gray-600">
              💡 Click nodes to configure • Drag to connect • Ctrl+Z to undo
            </div>
          </Panel>
        </ReactFlow>
      </div>

      {/* Right Sidebar - Node Configuration */}
      {showConfig && selectedNode && (
        <div className="w-96 bg-white border-l border-gray-200 overflow-y-auto">
          <ConfigPanel
            node={selectedNode}
            agents={agents}
            onUpdate={(config) => updateNodeConfig(selectedNode.id, config)}
            onClose={() => setShowConfig(false)}
            onDelete={() => deleteNode(selectedNode.id)}
            onDuplicate={() => duplicateNode(selectedNode)}
          />
        </div>
      )}
    </div>
  );
}

// Configuration Panel Component
interface ConfigPanelProps {
  node: Node;
  agents: Agent[];
  onUpdate: (config: any) => void;
  onClose: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function ConfigPanel({ node, agents, onUpdate, onClose, onDelete, onDuplicate }: ConfigPanelProps) {
  const nodeType = node.data.nodeType;
  const config = node.data.config || {};
  const nodeInfo = nodeTypes[nodeType as keyof typeof nodeTypes];
  const Icon = nodeInfo.icon;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: nodeInfo.color }}
            >
              <Icon className="text-white" size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{nodeInfo.label}</h3>
              <p className="text-xs text-gray-500">{nodeInfo.description}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <button
            onClick={onDuplicate}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 rounded transition-colors"
          >
            <Copy size={12} />
            Duplicate
          </button>
          <button
            onClick={onDelete}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-xs bg-red-50 text-red-600 hover:bg-red-100 rounded transition-colors"
          >
            <Trash2 size={12} />
            Delete
          </button>
        </div>
      </div>

      {/* Configuration Form */}
      <div className="flex-1 p-4 overflow-y-auto">
        {nodeType === 'file-upload' && (
          <FileUploadConfig config={config} onUpdate={onUpdate} />
        )}
        {nodeType === 'ai-extraction' && (
          <AIExtractionConfig config={config} agents={agents} onUpdate={onUpdate} />
        )}
        {nodeType === 'database-insert' && (
          <DatabaseConfig config={config} onUpdate={onUpdate} />
        )}
        {nodeType === 'excel-export' && (
          <ExcelExportConfig config={config} onUpdate={onUpdate} />
        )}
      </div>
    </div>
  );
}


// File Upload Configuration
function FileUploadConfig({ config, onUpdate }: { config: any; onUpdate: (config: any) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Data Source
        </label>
        <select
          value={config.dataSource || 'local'}
          onChange={(e) => onUpdate({ dataSource: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {dataSourceOptions.map((option) => {
            const Icon = option.icon;
            return (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            );
          })}
        </select>
        <p className="mt-1 text-xs text-gray-500">
          Where to get files from
        </p>
      </div>

      {config.dataSource === 'sharepoint' && (
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div className="text-xs font-medium text-blue-900 mb-2">SharePoint Configuration</div>
          <input
            type="text"
            placeholder="Site URL"
            value={config.sharepointSite || ''}
            onChange={(e) => onUpdate({ sharepointSite: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-blue-300 rounded mb-2"
          />
          <input
            type="text"
            placeholder="Folder Path"
            value={config.sharepointFolder || ''}
            onChange={(e) => onUpdate({ sharepointFolder: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-blue-300 rounded"
          />
        </div>
      )}

      {config.dataSource === 'google-drive' && (
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div className="text-xs font-medium text-blue-900 mb-2">Google Drive Configuration</div>
          <input
            type="text"
            placeholder="Folder ID"
            value={config.driveFolderId || ''}
            onChange={(e) => onUpdate({ driveFolderId: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-blue-300 rounded"
          />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Allowed File Types
        </label>
        <div className="space-y-2">
          {['pdf', 'docx', 'txt', 'csv', 'xlsx', 'json'].map((type) => (
            <label key={type} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.fileTypes?.includes(type) || false}
                onChange={(e) => {
                  const current = config.fileTypes || [];
                  const updated = e.target.checked
                    ? [...current, type]
                    : current.filter((t: string) => t !== type);
                  onUpdate({ fileTypes: updated });
                }}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700 uppercase">{type}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Max File Size (MB)
        </label>
        <input
          type="number"
          value={config.maxFileSize || 50}
          onChange={(e) => onUpdate({ maxFileSize: parseInt(e.target.value) })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          min="1"
          max="500"
        />
      </div>
    </div>
  );
}

// AI Extraction Configuration
function AIExtractionConfig({ config, agents, onUpdate }: { config: any; agents: Agent[]; onUpdate: (config: any) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Agent
        </label>
        <select
          value={config.agentId || ''}
          onChange={(e) => onUpdate({ agentId: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        >
          <option value="">Choose an agent...</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name} ({agent.model})
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-gray-500">
          The agent will process files with its custom instructions and knowledge base
        </p>
      </div>

      {config.agentId && (
        <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
          <div className="text-xs font-medium text-purple-900 mb-1">Agent Selected</div>
          <div className="text-xs text-purple-700">
            {agents.find(a => a.id === config.agentId)?.name}
          </div>
          <div className="text-xs text-purple-600 mt-1">
            {agents.find(a => a.id === config.agentId)?._count?.documents || 0} documents in knowledge base
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Additional Prompt (Optional)
        </label>
        <textarea
          value={config.prompt || ''}
          onChange={(e) => onUpdate({ prompt: e.target.value })}
          placeholder="Add extra instructions for this specific workflow..."
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 resize-none"
          rows={4}
        />
        <p className="mt-1 text-xs text-gray-500">
          This will be added to the agent's system prompt
        </p>
      </div>

      <div className="pt-4 border-t border-gray-200">
        <button
          onClick={() => window.open('/agents/new', '_blank')}
          className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium"
        >
          + Create New Agent
        </button>
      </div>
    </div>
  );
}

// Database Configuration
function DatabaseConfig({ config, onUpdate }: { config: any; onUpdate: (config: any) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Database Type
        </label>
        <select
          value={config.destination || 'postgresql'}
          onChange={(e) => onUpdate({ destination: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
        >
          {databaseOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Connection String
        </label>
        <input
          type="text"
          value={config.connectionString || ''}
          onChange={(e) => onUpdate({ connectionString: e.target.value })}
          placeholder="postgresql://user:pass@host:5432/db"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 font-mono text-sm"
        />
        <p className="mt-1 text-xs text-gray-500">
          Leave empty to use default connection
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Table Name
        </label>
        <input
          type="text"
          value={config.table || ''}
          onChange={(e) => onUpdate({ table: e.target.value })}
          placeholder="extracted_data"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Insert Mode
        </label>
        <select
          value={config.insertMode || 'insert'}
          onChange={(e) => onUpdate({ insertMode: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
        >
          <option value="insert">Insert New</option>
          <option value="upsert">Upsert (Insert or Update)</option>
          <option value="update">Update Existing</option>
        </select>
      </div>

      {config.insertMode === 'upsert' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Unique Key Column
          </label>
          <input
            type="text"
            value={config.uniqueKey || ''}
            onChange={(e) => onUpdate({ uniqueKey: e.target.value })}
            placeholder="id"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
          />
        </div>
      )}

      <div className="p-3 bg-green-50 rounded-lg border border-green-200">
        <div className="text-xs font-medium text-green-900 mb-1">💡 Pro Tip</div>
        <div className="text-xs text-green-700">
          Create the table first or enable auto-create in settings
        </div>
      </div>
    </div>
  );
}

// Excel Export Configuration
function ExcelExportConfig({ config, onUpdate }: { config: any; onUpdate: (config: any) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          File Name
        </label>
        <input
          type="text"
          value={config.filename || 'export.xlsx'}
          onChange={(e) => onUpdate({ filename: e.target.value })}
          placeholder="export.xlsx"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Sheet Name
        </label>
        <input
          type="text"
          value={config.sheetName || 'Sheet1'}
          onChange={(e) => onUpdate({ sheetName: e.target.value })}
          placeholder="Sheet1"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Include Headers
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.includeHeaders !== false}
            onChange={(e) => onUpdate({ includeHeaders: e.target.checked })}
            className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
          />
          <span className="text-sm text-gray-700">Add column headers to first row</span>
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Auto-fit Columns
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.autoFit !== false}
            onChange={(e) => onUpdate({ autoFit: e.target.checked })}
            className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
          />
          <span className="text-sm text-gray-700">Automatically adjust column widths</span>
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Date Format
        </label>
        <input
          type="text"
          value={config.dateFormat || 'YYYY-MM-DD'}
          onChange={(e) => onUpdate({ dateFormat: e.target.value })}
          placeholder="YYYY-MM-DD"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
        />
      </div>

      <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
        <div className="text-xs font-medium text-orange-900 mb-1">📊 Export Options</div>
        <div className="text-xs text-orange-700">
          File will be available for download after workflow completes
        </div>
      </div>
    </div>
  );
}

// Wrap with ReactFlowProvider
export function WorkflowDesigner(props: WorkflowDesignerProps) {
  return (
    <ReactFlowProvider>
      <WorkflowDesignerInner {...props} />
    </ReactFlowProvider>
  );
}
