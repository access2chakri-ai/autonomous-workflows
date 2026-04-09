import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginForm } from './components/auth/LoginForm';
import { RegisterForm } from './components/auth/RegisterForm';
import { Dashboard } from './pages/Dashboard';
import { Workflows } from './pages/Workflows';
import { Executions } from './pages/Executions';
import { WorkflowEditor } from './pages/WorkflowEditor';
import { Agents } from './pages/Agents';
import { AgentBuilder } from './pages/AgentBuilder';
import { Chat } from './pages/Chat';
import { ReviewQueue } from './pages/ReviewQueue';
import { ReviewTaskDetail } from './pages/ReviewTaskDetail';
import { useAuthStore } from './store/auth.store';
import { authService } from './services/auth.service';

const queryClient = new QueryClient();

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function Layout({ children }: { children: React.ReactNode }) {
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    await authService.logout();
    logout();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <a href="/" className="text-xl font-bold text-blue-600">
                Workflow Platform
              </a>
              <div className="ml-10 flex space-x-4">
                <a href="/" className="text-gray-700 hover:text-gray-900 px-3 py-2">
                  Dashboard
                </a>
                <a href="/workflows" className="text-gray-700 hover:text-gray-900 px-3 py-2">
                  Workflows
                </a>
                <a href="/agents" className="text-gray-700 hover:text-gray-900 px-3 py-2">
                  AI Agents
                </a>
                <a href="/executions" className="text-gray-700 hover:text-gray-900 px-3 py-2">
                  Executions
                </a>
                <a href="/reviews" className="text-gray-700 hover:text-gray-900 px-3 py-2">
                  Reviews
                </a>
              </div>
            </div>
            <div className="flex items-center">
              <button
                onClick={handleLogout}
                className="text-gray-700 hover:text-gray-900 px-3 py-2"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginForm />} />
          <Route path="/register" element={<RegisterForm />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/workflows"
            element={
              <PrivateRoute>
                <Layout>
                  <Workflows />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/workflows/:id"
            element={
              <PrivateRoute>
                <WorkflowEditor />
              </PrivateRoute>
            }
          />
          <Route
            path="/executions"
            element={
              <PrivateRoute>
                <Layout>
                  <Executions />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/agents"
            element={
              <PrivateRoute>
                <Agents />
              </PrivateRoute>
            }
          />
          <Route
            path="/agents/new"
            element={
              <PrivateRoute>
                <AgentBuilder />
              </PrivateRoute>
            }
          />
          <Route
            path="/agents/:id/edit"
            element={
              <PrivateRoute>
                <AgentBuilder />
              </PrivateRoute>
            }
          />
          <Route
            path="/chat/:agentId"
            element={
              <PrivateRoute>
                <Chat />
              </PrivateRoute>
            }
          />
          <Route
            path="/reviews"
            element={
              <PrivateRoute>
                <Layout>
                  <ReviewQueue />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/reviews/:id"
            element={
              <PrivateRoute>
                <ReviewTaskDetail />
              </PrivateRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
