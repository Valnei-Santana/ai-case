import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AnalysisPage } from './pages/AnalysisPage';
import { HistoryPage } from './pages/HistoryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlantsPage } from './pages/PlantsPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<AnalysisPage />} />
        <Route path="plantas" element={<PlantsPage />} />
        <Route path="historico" element={<HistoryPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
