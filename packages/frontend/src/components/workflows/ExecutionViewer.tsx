import { useState, useEffect } from 'react';
import { executionService } from '../../services/execution.service';
import { fileService } from '../../services/file.service';

interface ExecutionViewerProps {
  executionId: string;
  workflowNodes: any[];
  onClose: () => void;
}

export function ExecutionViewer({ executionId, workflowNodes, onClose }: ExecutionViewerProps) {
  const [execution, setExecution] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    loadExecution();
  }, [executionId]);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      if (execution?.status === 'running' || execution?.status === 'pending') {
        loadExecution();
      } else {
        setAutoRefresh(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [autoRefresh, execution?.status]);

  const loadExecution = async () => {
    try {
      const data = await executionService.getOne(executionId);
      console.log('Loaded execution:', data);
      console.log('Node executions:', data.nodeExecutions);
      console.log('Node executions type:', typeof data.nodeExecutions);
      setExecution(data);
      setLoading(false);
    } catch (error) {
      console.error('Failed to load execution', error);
      setLoading(false);
    }
  };

  const getNodeStatus = (nodeId: string) => {
    if (!execution?.nodeExecutions) {
      console.log('No nodeExecutions found');
      return 'pending';
    }
    
    // Handle if nodeExecutions is a string (needs parsing)
    const nodeExecutions = typeof execution.nodeExecutions === 'string' 
      ? JSON.parse(execution.nodeExecutions) 
      : execution.nodeExecutions;
    
    const nodeExec = nodeExecutions.find((ne: any) => ne.nodeId === nodeId);
    if (!nodeExec) {
      console.log('Node execution not found for:', nodeId);
      return 'pending';
    }
    
    return nodeExec.success ? 'success' : nodeExec.error ? 'failed' : 'running';
  };

  const getNodeExecution = (nodeId: string) => {
    if (!execution?.nodeExecutions) return null;
    
    // Handle if nodeExecutions is a string (needs parsing)
    const nodeExecutions = typeof execution.nodeExecutions === 'string' 
      ? JSON.parse(execution.nodeExecutions) 
      : execution.nodeExecutions;
    
    return nodeExecutions.find((ne: any) => ne.nodeId === nodeId);
  };

  const downloadResults = () => {
    const dataStr = JSON.stringify(execution, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `execution-${executionId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcelFile = async () => {
    // Find excel export node execution
    const excelNode = execution?.nodeExecutions?.find((ne: any) => 
      ne.output?.fileId && ne.output?.path?.includes('.xlsx')
    );
    
    console.log('Excel node found:', excelNode);
    console.log('File ID:', excelNode?.output?.fileId);
    
    if (!excelNode?.output?.fileId) {
      alert('No Excel file found in execution results');
      return;
    }

    try {
      await fileService.download(
        excelNode.output.fileId, 
        excelNode.output.filename || 'export.xlsx'
      );
    } catch (error: any) {
      console.error('Download error details:', error);
      alert('Failed to download file: ' + error.message);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-green-100 text-green-800 border-green-300';
      case 'failed': return 'bg-red-100 text-red-800 border-red-300';
      case 'running': return 'bg-blue-100 text-blue-800 border-blue-300 animate-pulse';
      case 'pending': return 'bg-gray-100 text-gray-600 border-gray-300';
      default: return 'bg-gray-100 text-gray-600 border-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success': return '✓';
      case 'failed': return '✗';
      case 'running': return '⟳';
      case 'pending': return '○';
      default: return '○';
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <div className="mt-4 text-gray-600">Loading execution...</div>
        </div>
      </div>
    );
  }

  const hasExcelOutput = execution?.nodeExecutions?.some((ne: any) => 
    ne.output?.fileId && ne.output?.path?.includes('.xlsx')
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold text-gray-900">Execution Progress</h2>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(execution?.status)}`}>
              {execution?.status?.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hasExcelOutput && (
              <button
                onClick={downloadExcelFile}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
              >
                <span>📥</span>
                Download Excel
              </button>
            )}
            <button
              onClick={downloadResults}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <span>💾</span>
              Download JSON
            </button>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Execution Info */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
          <div className="grid grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-gray-500">Execution ID</div>
              <div className="font-mono text-xs">{execution?.id}</div>
            </div>
            <div>
              <div className="text-gray-500">Started</div>
              <div className="font-medium">{new Date(execution?.startedAt).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-gray-500">Duration</div>
              <div className="font-medium">
                {execution?.duration ? `${(execution.duration / 1000).toFixed(2)}s` : 'In progress...'}
              </div>
            </div>
            <div>
              <div className="text-gray-500">Trigger</div>
              <div className="font-medium capitalize">{execution?.triggerType || 'manual'}</div>
            </div>
          </div>
        </div>

        {/* Node Executions */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-4">
            {workflowNodes.map((node, index) => {
              const nodeExec = getNodeExecution(node.id);
              const status = getNodeStatus(node.id);
              
              return (
                <div key={node.id} className="border border-gray-200 rounded-lg overflow-hidden">
                  {/* Node Header */}
                  <div className={`p-4 border-l-4 ${
                    status === 'success' ? 'border-green-500 bg-green-50' :
                    status === 'failed' ? 'border-red-500 bg-red-50' :
                    status === 'running' ? 'border-blue-500 bg-blue-50' :
                    'border-gray-300 bg-gray-50'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{getStatusIcon(status)}</span>
                        <div>
                          <div className="font-semibold text-gray-900">
                            Step {index + 1}: {typeof node.data?.label === 'string' ? node.data.label : (node.data?.nodeType || node.type)}
                          </div>
                          <div className="text-sm text-gray-600">
                            Type: {node.data?.nodeType || node.type}
                          </div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                        {status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Node Details */}
                  {nodeExec && (
                    <div className="p-4 bg-white space-y-3">
                      {/* Input */}
                      {nodeExec.input && Object.keys(nodeExec.input).length > 0 && (
                        <div>
                          <div className="text-sm font-medium text-gray-700 mb-2">📥 Input:</div>
                          <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto border border-gray-200">
                            {JSON.stringify(nodeExec.input, null, 2)}
                          </pre>
                        </div>
                      )}

                      {/* Output */}
                      {nodeExec.output && (
                        <div>
                          <div className="text-sm font-medium text-gray-700 mb-2">📤 Output:</div>
                          <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto border border-gray-200 max-h-64">
                            {JSON.stringify(nodeExec.output, null, 2)}
                          </pre>
                        </div>
                      )}

                      {/* Logs */}
                      {nodeExec.logs && nodeExec.logs.length > 0 && (
                        <div>
                          <div className="text-sm font-medium text-gray-700 mb-2">📋 Logs:</div>
                          <div className="bg-gray-900 text-green-400 p-3 rounded text-xs font-mono space-y-1 max-h-48 overflow-y-auto">
                            {nodeExec.logs.map((log: string, i: number) => (
                              <div key={i}>{log}</div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Error */}
                      {nodeExec.error && (
                        <div>
                          <div className="text-sm font-medium text-red-700 mb-2">❌ Error:</div>
                          <div className="bg-red-50 text-red-800 p-3 rounded text-sm border border-red-200">
                            {nodeExec.error}
                          </div>
                        </div>
                      )}

                      {/* Execution Time */}
                      {nodeExec.duration && (
                        <div className="text-xs text-gray-500">
                          ⏱️ Execution time: {nodeExec.duration}ms
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            {(execution?.status === 'running' || execution?.status === 'pending') && (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                <span>Auto-refreshing every second...</span>
              </>
            )}
            {execution?.status === 'success' && (
              <span className="text-green-600 font-medium">✓ Execution completed successfully</span>
            )}
            {execution?.status === 'failed' && (
              <span className="text-red-600 font-medium">✗ Execution failed</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
