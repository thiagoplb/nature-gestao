import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ImportDetailPage from '../features/imports/ImportDetailPage';
import ImportsPage from '../features/imports/ImportsPage';
import HistoryPage from '../features/price-history/HistoryPage';
import ProductsPage from '../features/products/ProductsPage';
import SuppliersPage from '../features/suppliers/SuppliersPage';
import Layout from './Layout';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/produtos" replace />} />
        <Route path="produtos" element={<ProductsPage />} />
        <Route path="fornecedores" element={<SuppliersPage />} />
        <Route path="importacoes" element={<ImportsPage />} />
        <Route path="importacoes/:id" element={<ImportDetailPage />} />
        <Route path="historico" element={<HistoryPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
