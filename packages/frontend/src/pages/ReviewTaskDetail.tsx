import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { reviewService, ReviewTask } from '../services/review.service';

export function ReviewTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<ReviewTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [editedData, setEditedData] = useState<any>({});
  const [isEditing, setIsEditing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);

  useEffect(() => {
    if (id) {
      loadTask();
    }
  }, [id]);

  const loadTask = async () => {
    try {
      setLoading(true);
      const foundTask = await reviewService.getTask(id!);
      setTask(foundTask);
      setEditedData(foundTask.extractedData || {});
    } catch (error) {
      console.error('Failed to load review task', error);
      navigate('/reviews');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!task) return;
    
    try {
      setActionLoading(true);
      await reviewService.approveTask(task.id, notes || undefined);
      navigate('/reviews');
    } catch (error) {
      console.error('Failed to approve task', error);
      alert('Failed to approve task. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!task || !rejectReason.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }
    
    try {
      setActionLoading(true);
      await reviewService.rejectTask(task.id, rejectReason);
      navigate('/reviews');
    } catch (error) {
      console.error('Failed to reject task', error);
      alert('Failed to reject task. Please try again.');
    } finally {
      setActionLoading(false);
      setShowRejectModal(false);
    }
  };

  const handleEditAndApprove = async () => {
    if (!task) return;
    
    try {
      setActionLoading(true);
      await reviewService.editAndApprove(task.id, editedData, notes || undefined);
      navigate('/reviews');
    } catch (error) {
      console.error('Failed to edit and approve task', error);
      alert('Failed to edit and approve task. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleFieldEdit = (fieldPath: string, value: any) => {
    setEditedData((prev: any) => {
      const newData = { ...prev };
      const keys = fieldPath.split('.');
      let current = newData;
      
      for (let i = 0; i < keys.length - 1; i++) {
        if (!current[keys[i]]) {
          current[keys[i]] = {};
        }
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      return newData;
    });
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getConfidenceLabel = (score: number) => {
    if (score >= 80) return 'High';
    if (score >= 60) return 'Medium';
    return 'Low';
  };

  const renderValue = (value: any): string => {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  };

  const renderDataComparison = () => {
    if (!task) return null;

    const extractedFields = Object.keys(task.extractedData || {});
    const confidenceScores = task.confidenceScores?.fields || {};

    return (
      <div className="space-y-4">
        {extractedFields.map((field) => {
          const sourceValue = task.sourceData?.[field];
          const extractedValue = task.extractedData?.[field];
          const editedValue = editedData?.[field];
          const confidence = confidenceScores[field] || 0;
          const hasChanged = isEditing && editedValue !== extractedValue;

          return (
            <div key={field} className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-900">{field}</h3>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getConfidenceColor(confidence)}`}>
                    {getConfidenceLabel(confidence)} ({confidence}%)
                  </span>
                  {hasChanged && (
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-600">
                      Modified
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Source Data */}
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">
                    Source Data
                  </label>
                  <div className="bg-gray-50 rounded p-3 text-sm text-gray-700 font-mono whitespace-pre-wrap break-words">
                    {renderValue(sourceValue)}
                  </div>
                </div>

                {/* Extracted/Edited Data */}
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">
                    {isEditing ? 'Edited Data' : 'Extracted Data'}
                  </label>
                  {isEditing ? (
                    <textarea
                      value={renderValue(editedValue)}
                      onChange={(e) => handleFieldEdit(field, e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                      rows={3}
                    />
                  ) : (
                    <div className="bg-blue-50 rounded p-3 text-sm text-gray-700 font-mono whitespace-pre-wrap break-words">
                      {renderValue(extractedValue)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg text-gray-600">Loading review task...</div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg text-gray-600">Task not found</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/reviews')}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back to Queue
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Review Task</h1>
                <p className="text-sm text-gray-500">ID: {task.id}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded text-sm font-medium ${
                task.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                task.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                task.status === 'approved' ? 'bg-green-100 text-green-800' :
                task.status === 'rejected' ? 'bg-red-100 text-red-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {task.status.replace('_', ' ')}
              </span>
              <span className={`px-3 py-1 rounded text-sm font-medium ${
                task.priority === 'urgent' ? 'bg-red-100 text-red-800' :
                task.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {task.priority}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Task Info */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Task Information</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Workflow</label>
              <div className="text-sm text-gray-900">{task.workflow?.name || 'Unknown'}</div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Created</label>
              <div className="text-sm text-gray-900">{new Date(task.createdAt).toLocaleString()}</div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Overall Confidence</label>
              <div className="text-sm">
                <span className={`px-2 py-1 rounded ${getConfidenceColor(task.confidenceScores?.overall || 0)}`}>
                  {task.confidenceScores?.overall || 0}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Validation Errors */}
        {task.validationErrors && task.validationErrors.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-semibold text-red-900 mb-2">Validation Errors</h3>
            <ul className="list-disc list-inside space-y-1">
              {task.validationErrors.map((error: any, index: number) => (
                <li key={index} className="text-sm text-red-700">
                  <strong>{error.field}:</strong> {error.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Data Comparison */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Data Review</h2>
            {!isEditing && task.status === 'pending' && (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Edit Data
              </button>
            )}
            {isEditing && (
              <button
                onClick={() => {
                  setIsEditing(false);
                  setEditedData(task.extractedData || {});
                }}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                Cancel Editing
              </button>
            )}
          </div>
          {renderDataComparison()}
        </div>

        {/* Notes */}
        {task.status === 'pending' && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Review Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this review..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
          </div>
        )}

        {/* Actions */}
        {task.status === 'pending' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Review Actions</h2>
            <div className="flex gap-4">
              <button
                onClick={isEditing ? handleEditAndApprove : handleApprove}
                disabled={actionLoading}
                className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {actionLoading ? 'Processing...' : isEditing ? 'Save Changes & Approve' : 'Approve'}
              </button>
              <button
                onClick={() => setShowRejectModal(true)}
                disabled={actionLoading}
                className="flex-1 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                Reject
              </button>
            </div>
          </div>
        )}

        {/* Already Reviewed */}
        {task.status !== 'pending' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Review Result</h2>
            <div className="space-y-2">
              <div>
                <label className="block text-sm font-medium text-gray-500">Status</label>
                <div className="text-sm text-gray-900 capitalize">{task.status.replace('_', ' ')}</div>
              </div>
              {task.reviewedAt && (
                <div>
                  <label className="block text-sm font-medium text-gray-500">Reviewed At</label>
                  <div className="text-sm text-gray-900">{new Date(task.reviewedAt).toLocaleString()}</div>
                </div>
              )}
              {task.reviewedBy && (
                <div>
                  <label className="block text-sm font-medium text-gray-500">Reviewed By</label>
                  <div className="text-sm text-gray-900">{task.reviewedBy}</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Reject Review Task</h3>
            <p className="text-sm text-gray-600 mb-4">
              Please provide a reason for rejecting this task. This will help improve future extractions.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 mb-4"
              rows={4}
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectReason.trim() || actionLoading}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Rejecting...' : 'Reject Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
