import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { HireEmployee } from './pages/HireEmployee';
import { AgentDashboard } from './pages/AgentDashboard';
import { Analytics } from './pages/Analytics';
import { Policies } from './pages/Policies';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="employees" element={<Employees />} />
            <Route path="hire" element={<HireEmployee />} />
            <Route path="agents" element={<AgentDashboard />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="policies" element={<Policies />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

