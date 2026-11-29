import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { buildImportSummary, product, supplier } from '../test/support/fixtures';
import { jsonResponse, stubFetch } from '../test/support/http';
import App, { AppRoutes } from './App';

function stubAll() {
  return stubFetch((url) => {
    switch (url) {
      case '/api/products':
        return jsonResponse([product]);
      case '/api/suppliers':
        return jsonResponse([supplier]);
      case '/api/imports':
        return jsonResponse([buildImportSummary()]);
      case '/api/price-history':
        return jsonResponse([]);
      default:
        return undefined;
    }
  });
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('AppRoutes', () => {
  it('redirects the root to products', async () => {
    stubAll();

    renderAt('/');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Produtos' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['/fornecedores', 'Fornecedores'],
    ['/importacoes', 'Importações'],
    ['/historico', 'Histórico de preços'],
  ])('renders %s', async (path, heading) => {
    stubAll();

    renderAt(path);

    expect(
      await screen.findByRole('heading', { level: 2, name: heading }),
    ).toBeInTheDocument();
  });

  it('shows the main navigation', () => {
    stubAll();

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
    stubAll();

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
  it('renders the router at the current address', async () => {
    stubAll();
    window.history.pushState({}, '', '/historico');

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Histórico de preços',
      }),
    ).toBeInTheDocument();

    window.history.pushState({}, '', '/');
  });
});
