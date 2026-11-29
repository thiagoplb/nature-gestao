import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProductsPage from '../features/products/ProductsPage';
import SuppliersPage from '../features/suppliers/SuppliersPage';
import Layout from './Layout';
import SectionPage from './SectionPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/produtos" replace />} />
        <Route path="produtos" element={<ProductsPage />} />
        <Route path="fornecedores" element={<SuppliersPage />} />
        <Route
          path="importacoes"
          element={<SectionPage title="Importações" />}
        />
        <Route
          path="historico"
          element={<SectionPage title="Histórico de preços" />}
        />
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
