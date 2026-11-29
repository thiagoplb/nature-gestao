import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App, { AppRoutes } from './App';
import { sections } from './sections';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('AppRoutes', () => {
  it('redirects the root to products', () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { level: 2, name: 'Produtos' }),
    ).toBeInTheDocument();
  });

  it.each(sections)('renders $title at /$path', (section) => {
    renderAt(`/${section.path}`);

    expect(
      screen.getByRole('heading', { level: 2, name: section.title }),
    ).toBeInTheDocument();
  });

  it('marks the active section in the navigation', () => {
    renderAt('/importacoes');

    expect(
      screen.getByRole('link', { name: 'Importações' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('link', { name: 'Produtos' }),
    ).not.toHaveAttribute('aria-current');
  });
});

describe('App', () => {
  it('renders the router at the current address', () => {
    window.history.pushState({}, '', '/historico');

    render(<App />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Histórico de preços' }),
    ).toBeInTheDocument();

    window.history.pushState({}, '', '/');
  });
});
