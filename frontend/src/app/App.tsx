import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './Layout';
import SectionPage from './SectionPage';
import { sections } from './sections';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/produtos" replace />} />
        {sections.map((section) => (
          <Route
            key={section.path}
            path={section.path}
            element={<SectionPage title={section.title} />}
          />
        ))}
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
