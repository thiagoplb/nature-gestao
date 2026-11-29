import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { jsonResponse, stubFetch } from '../test/support/http';
import App, { AppRoutes } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('AppRoutes', () => {
  it('redirects the root to products', async () => {
    stubFetch(() => jsonResponse([]));

    renderAt('/');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Produtos' }),
    ).toBeInTheDocument();
  });

  it('renders the suppliers page', async () => {
    stubFetch(() => jsonResponse([]));

    renderAt('/fornecedores');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Fornecedores' }),
    ).toBeInTheDocument();
  });

  it.each(['importacoes', 'historico'])(
    'renders the placeholder for /%s',
    (path) => {
      renderAt(`/${path}`);

      expect(
        screen.getByRole('heading', { level: 2 }),
      ).toBeInTheDocument();
    },
  );

  it('shows the main navigation', () => {
    renderAt('/importacoes');

    for (const name of [
      'Produtos',
      'Fornecedores',
      'Importações',
      'Histórico de preços',
    ]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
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
