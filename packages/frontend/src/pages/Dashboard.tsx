import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { executionService } from '../services/execution.service';
import { workflowService } from '../services/workflow.service';

export function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsData, workflowsData, executionsData] = await Promise.all([
        executionService.getStats(),
        workflowService.getAll(),
        executionService.getAll({ limit: 5 }),
      ]);
      setStats(statsData);
      setWorkflows(workflowsData);
      setExecutions(executionsData);
    } catch (error) {
      console.error('Failed to load dashboard data', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Total Executions</div>
          <div className="text-3xl font-bold">{stats?.total || 0}</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Success Rate</div>
          <div className="text-3xl font-bold text-green-600">{stats?.successRate || 0}%</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Running</div>
          <div className="text-3xl font-bold text-blue-600">{stats?.running || 0}</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Failed</div>
          <div className="text-3xl font-bold text-red-600">{stats?.failed || 0}</div>
        </div>
      </div>

      {/* Workflows */}
      <div className="bg-white rounded-lg shadow mb-8">
        <div className="p-6 border-b flex justify-between items-center">
          <h2 className="text-xl font-bold">Workflows</h2>
          <Link
            to="/workflows/new"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Create Workflow
          </Link>
        </div>
        <div className="p-6">
          {workflows.length === 0 ? (
            <p className="text-gray-500">No workflows yet. Create your first workflow!</p>
          ) : (
            <div className="space-y-4">
              {workflows.slice(0, 5).map((workflow) => (
                <Link
                  key={workflow.id}
                  to={`/workflows/${workflow.id}`}
                  className="block p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="font-medium">{workflow.name}</div>
                  <div className="text-sm text-gray-500">{workflow.description}</div>
                  <div className="text-xs text-gray-400 mt-2">
                    Status: <span className="font-medium">{workflow.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Executions */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold">Recent Executions</h2>
        </div>
        <div className="p-6">
          {executions.length === 0 ? (
            <p className="text-gray-500">No executions yet.</p>
          ) : (
            <div className="space-y-4">
              {executions.map((execution) => (
                <Link
                  key={execution.id}
                  to={`/executions/${execution.id}`}
                  className="block p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-medium">{execution.workflow?.name}</div>
                      <div className="text-sm text-gray-500">
                        {new Date(execution.startedAt).toLocaleString()}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 text-xs rounded ${
                        execution.status === 'success'
                          ? 'bg-green-100 text-green-800'
                          : execution.status === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : execution.status === 'running'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {execution.status}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
