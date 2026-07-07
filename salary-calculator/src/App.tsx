import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import SetupPage from '@/pages/SetupPage';
import DashboardPage from '@/pages/DashboardPage';
import { useSalaryStore } from '@/store/useSalaryStore';

function AppRoutes() {
  const settings = useSalaryStore((state) => state.settings);
  return (
    <Routes>
      <Route path="/" element={settings ? <DashboardPage /> : <SetupPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}
