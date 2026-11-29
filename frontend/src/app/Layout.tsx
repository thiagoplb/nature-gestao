import { NavLink, Outlet } from 'react-router-dom';
import { sections } from './sections';

export default function Layout() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Nature Gestão</h1>
        <nav aria-label="Navegação principal">
          <ul className="app-nav">
            {sections.map((section) => (
              <li key={section.path}>
                <NavLink to={`/${section.path}`}>{section.title}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  );
}
