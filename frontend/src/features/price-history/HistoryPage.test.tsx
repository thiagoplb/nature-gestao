import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  buildImportSummary,
  buildPriceEntry,
  product,
  supplier,
} from '../../test/support/fixtures';
import { jsonResponse, stubFetch } from '../../test/support/http';
import HistoryPage from './HistoryPage';

function stubOptions(
  entries: ReturnType<typeof buildPriceEntry>[] = [],
  historyMatcher: (url: string) => Response | undefined = () =>
    jsonResponse(entries),
) {  return stubFetch((url) => {
    if (url === '/api/products') return jsonResponse([product]);
    if (url === '/api/suppliers') return jsonResponse([supplier]);
    if (url === '/api/imports') return jsonResponse([buildImportSummary()]);
    if (url.startsWith('/api/price-history')) return historyMatcher(url);
    return undefined;
  });
}

describe('HistoryPage', () => {
  it('shows loading and then the history', async () => {
    stubOptions([
      buildPriceEntry({
        classification: 'INCREASED',
        previous_price: '32.00',
        difference: '3.00',
        variation_percent: '9.38',
        price: '35.00',
      }),
    ]);

    render(<HistoryPage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando histórico…',
    );

    expect(await screen.findByRole('cell', { name: 'Açúcar de coco' })).toBeInTheDocument();
    expect(screen.getByText('R$ 35,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 3,00')).toBeInTheDocument();
    expect(screen.getAllByText('+9,38%').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Aumentou +9,38%')).toBeInTheDocument();
  });

  it('filters by product, supplier and import', async () => {
    const entry = buildPriceEntry();
    const fetchMock = stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/suppliers') return jsonResponse([supplier]);
      if (url === '/api/imports') return jsonResponse([buildImportSummary()]);
      if (url.startsWith('/api/price-history')) return jsonResponse([entry]);
      return undefined;
    });
    const user = userEvent.setup();

    render(<HistoryPage />);
    await screen.findByRole('cell', { name: 'Açúcar de coco' });

    await user.selectOptions(screen.getByLabelText('Produto'), '1');
    await user.selectOptions(screen.getByLabelText('Fornecedor'), '1');
    await user.selectOptions(screen.getByLabelText('Importação'), 'imp-1');
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/price-history?product_id=1&supplier_id=1&import_id=imp-1',
      undefined,
    );
  });

  it('clears the filters and reloads the full history', async () => {
    const fetchMock = stubOptions();
    const user = userEvent.setup();

    render(<HistoryPage />);
    await screen.findByText('Nenhum preço no histórico para os filtros.');

    await user.selectOptions(screen.getByLabelText('Produto'), '1');
    await user.click(screen.getByRole('button', { name: 'Limpar' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/price-history', undefined);
    expect(screen.getByLabelText('Produto')).toHaveValue('');
  });

  it('shows the empty state', async () => {
    stubOptions();

    render(<HistoryPage />);

    expect(
      await screen.findByText('Nenhum preço no histórico para os filtros.'),
    ).toBeInTheDocument();
  });

  it('shows a load error and retries', async () => {
    let calls = 0;
    stubOptions([], () => {
      calls += 1;
      return calls === 1
        ? jsonResponse({ error: { code: 'unknown_error', message: 'x' } }, 500)
        : jsonResponse([buildPriceEntry()]);
    });
    const user = userEvent.setup();

    render(<HistoryPage />);

    expect(
      await screen.findByText('Não foi possível carregar o histórico.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('cell', { name: 'Açúcar de coco' })).toBeInTheDocument();
  });

  it('shows the import option with file and date', async () => {
    stubOptions();

    render(<HistoryPage />);
    await screen.findByText('Nenhum preço no histórico para os filtros.');

    const select = screen.getByLabelText('Importação');
    expect(
      within(select).getByRole('option', {
        name: 'Fornecedor_1.pdf — 01/11/2026',
      }),
    ).toBeInTheDocument();
  });
});
