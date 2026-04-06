import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { WorkflowDesigner } from '../components/workflows/WorkflowDesigner';
import { ExecutionViewer } from '../components/workflows/ExecutionViewer';
import { workflowService } from '../services/workflow.service';
import { executionService } from '../services/execution.service';

export function WorkflowEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workflow, setWorkflow] = useState<any>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [showExecutionViewer, setShowExecutionViewer] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [executions, setExecutions] = useState<any[]>([]);

  useEffect(() => {
    if (id && id !== 'new') {
      loadWorkflow();
      loadExecutions();
    } else {
      setInitialLoading(false);
    }
  }, [id]);

  const loadWorkflow = async () => {
    setInitialLoading(true);
    try {
      console.log('Loading workflow:', id);
      const data = await workflowService.getOne(id!);
      console.log('Workflow loaded:', data);
      setWorkflow(data);
      setName(data.name);
      setDescription(data.description || '');
    } catch (error) {
      console.error('Failed to load workflow', error);
      alert('Failed to load workflow: ' + (error as any).message);
    } finally {
      setInitialLoading(false);
    }
  };

  const loadExecutions = async () => {
    try {
      const data = await executionService.getAll({ workflowId: id, limit: 10 });
      setExecutions(data);
    } catch (error) {
      console.error('Failed to load executions', error);
    }
  };

  const handleViewExecution = async (execution: any) => {
    // Load full execution details with node executions
    try {
      const fullExecution = await executionService.getOne(execution.id);
      setExecutionId(fullExecution.id);
      setShowExecutionViewer(true);
      setShowHistory(false);
    } catch (error) {
      console.error('Failed to load execution details', error);
      alert('Failed to load execution details');
    }
  };

  const handleSave = async (nodes: any[], edges: any[]) => {
    if (!name) {
      alert('Please enter a workflow name');
      return;
    }

    setLoading(true);
    try {
      const data = {
        name,
        description,
        nodes,
        edges,
      };

      if (id && id !== 'new') {
        await workflowService.update(id, data);
        alert('Workflow updated successfully!');
      } else {
        const newWorkflow = await workflowService.create(data);
        alert('Workflow created successfully!');
        navigate(`/workflows/${newWorkflow.id}`);
      }
    } catch (error: any) {
      alert('Failed to save workflow: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!id || id === 'new') {
      alert('Please save the workflow first before executing');
      return;
    }

    const hasFileUpload = workflow?.nodes?.some((node: any) => 
      node.data?.nodeType === 'file-upload' || node.type === 'file-upload'
    );

    let executionInput: any = {};

    if (hasFileUpload) {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.pdf,.docx,.xlsx,.csv,.txt,.json';
      
      fileInput.onchange = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file) {
          alert('No file selected');
          return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64Content = event.target?.result as string;
          const base64Data = base64Content.split(',')[1];

          executionInput = {
            fileContent: base64Data,
            fileName: file.name,
            mimeType: file.type,
            fileSize: file.size,
          };

          await startExecution(executionInput);
        };
        reader.readAsDataURL(file);
      };

      fileInput.click();
    } else {
      await startExecution(executionInput);
    }
  };

  const startExecution = async (input: any) => {
    try {
      const execution = await executionService.start({
        workflowId: id!,
        input: input
      });
      setExecutionId(execution.id);
      setShowExecutionViewer(true);
      // Reload executions after starting new one
      setTimeout(() => loadExecutions(), 1000);
    } catch (error: any) {
      console.error('Execution error:', error);
      alert('Failed to start execution: ' + (error.response?.data?.error || error.message));
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-full mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/workflows')}
              className="text-gray-600 hover:text-gray-900 transition-colors"
            >
              ← Back
            </button>
            <div className="flex-1">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Workflow Name"
                className="text-xl font-bold border-none focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 py-1 w-full"
                disabled={loading}
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                className="text-sm text-gray-600 border-none focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 py-1 w-full mt-1"
                disabled={loading}
              />
            </div>
            <div className="flex items-center gap-2">
              {workflow && (
                <div className="text-xs text-gray-500 mr-2">
                  Last saved: {new Date(workflow.updatedAt).toLocaleString()}
                </div>
              )}
              {id && id !== 'new' && executions.length > 0 && (
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
                >
                  <span>📊</span>
                  Run History ({executions.length})
                </button>
              )}
              {id && id !== 'new' && (
                <button
                  onClick={handleExecute}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
                >
                  <span className="text-lg">▶</span>
                  Execute
                </button>
              )}
              {loading && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                  Saving...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-hidden flex">
        {/* Workflow Designer */}
        <div className={`${showHistory ? 'w-2/3' : 'w-full'} transition-all duration-300`}>
          {initialLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <div className="text-gray-500">Loading workflow...</div>
              </div>
            </div>
          ) : (
            <div className="h-full">
              <WorkflowDesigner
                key={workflow?.id || 'new'}
                initialNodes={workflow?.nodes || []}
                initialEdges={workflow?.edges || []}
                onSave={handleSave}
              />
            </div>
          )}
        </div>

        {/* Run History Sidebar */}
        {showHistory && (
          <div className="w-1/3 border-l border-gray-200 bg-white overflow-y-auto">
            <div className="p-4 border-b border-gray-200 bg-gray-50 sticky top-0">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Run History</h3>
                <button
                  onClick={() => setShowHistory(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="p-4 space-y-3">
              {executions.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  No executions yet
                </div>
              ) : (
                executions.map((execution) => {
                  const duration = execution.duration 
                    ? `${(execution.duration / 1000).toFixed(2)}s`
                    : '-';
                  
                  return (
                    <div
                      key={execution.id}
                      onClick={() => handleViewExecution(execution)}
                      className="border border-gray-200 rounded-lg p-3 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`px-2 py-1 text-xs rounded font-medium ${
                            execution.status === 'success'
                              ? 'bg-green-100 text-green-800'
                              : execution.status === 'failed'
                              ? 'bg-red-100 text-red-800'
                              : execution.status === 'running'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {execution.status === 'success' ? '✓' : execution.status === 'failed' ? '✗' : '⟳'} {execution.status.toUpperCase()}
                        </span>
                        <span className="text-xs text-gray-500">{duration}</span>
                      </div>
                      <div className="text-xs text-gray-600">
                        {new Date(execution.startedAt).toLocaleString()}
                      </div>
                      {execution.error && (
                        <div className="text-xs text-red-600 mt-1 truncate">
                          Error: {execution.error}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Execution Viewer Modal */}
      {showExecutionViewer && executionId && workflow && (
        <ExecutionViewer
          executionId={executionId}
          workflowNodes={workflow.nodes || []}
          onClose={() => {
            setShowExecutionViewer(false);
            setExecutionId(null);
            loadExecutions(); // Refresh history when closing
          }}
        />
      )}
    </div>
  );
}
