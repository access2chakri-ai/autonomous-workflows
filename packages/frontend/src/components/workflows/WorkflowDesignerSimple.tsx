import { useState } from 'react';

export function WorkflowDesignerSimple() {
  const [test, setTest] = useState('Hello from Workflow Designer!');
  
  return (
    <div className="h-full w-full flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">{test}</h1>
        <button
          onClick={() => setTest('Button clicked!')}
          className="px-4 py-2 bg-blue-600 text-white rounded"
        >
          Test Button
        </button>
      </div>
    </div>
  );
}
