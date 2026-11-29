import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  buildImportDetail,
  buildImportItem,
  product,
} from '../../test/support/fixtures';
import { jsonResponse, stubFetch } from '../../test/support/http';
import ImportDetailPage from './ImportDetailPage';

function renderDetail(id = 'imp-1') {
  return render(
    <MemoryRouter initialEntries={[`/importacoes/${id}`]}>
      <Routes>
        <Route path="/importacoes/:id" element={<ImportDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function comparison(
  classification: 'INCREASED' | 'NEW' | 'PENDING',
  overrides: Record<string, unknown> = {},
) {
  const isPending = classification === 'PENDING';
  return {
    classification,
    previous_price: isPending || classification === 'NEW' ? null : '32.00',
    current_price: isPending ? null : '35.00',
    difference: isPending || classification === 'NEW' ? null : '3.00',
    variation_percent:
      classification === 'INCREASED' ? '9.38' : null,
    ...overrides,
  };
}

describe('ImportDetailPage review', () => {
  it('shows the review items with issues and suggestion', async () => {
    stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });

    renderDetail();

    expect(await screen.findByText('Aguardando revisão')).toBeInTheDocument();
    expect(screen.getByText('ACUCAR DE COCO')).toBeInTheDocument();
    expect(
      screen.getByText('Pendências: Sem produto associado'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sugestão: Açúcar de coco/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirmar importação' }),
    ).toBeInTheDocument();
  });

  it('accepts a product suggestion', async () => {
    const updated = buildImportItem({
      status: 'VALID',
      issues: [],
      product_id: 1,
      product_name: 'Açúcar de coco',
      auto_linked: true,
      suggested_product_id: null,
      suggested_product_name: null,
    });
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/items/1' && init?.method === 'PATCH') {
        return jsonResponse(updated);
      }
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByText('ACUCAR DE COCO');

    await user.click(
      within(screen.getByRole('listitem')).getByRole('button', {
        name: 'Aceitar sugestão',
      }),
    );

    expect(
      await screen.findByText(
        'Associado automaticamente ao produto Açúcar de coco.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Item atualizado.');

    const patch = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'PATCH',
    );
    expect(patch?.[1]?.body).toBe(JSON.stringify({ product_id: 1 }));
  });

  it('saves an edited price', async () => {
    const updated = buildImportItem({ price: '35.00' });
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/items/1' && init?.method === 'PATCH') {
        return jsonResponse(updated);
      }
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByText('ACUCAR DE COCO');

    const card = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('ACUCAR DE COCO'))!;
    const price = within(card).getByLabelText('Preço');
    await user.clear(price);
    await user.type(price, '35,00');
    await user.click(
      within(card).getByRole('button', { name: 'Salvar item' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Item atualizado.',
    );

    const patch = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'PATCH',
    );
    expect(patch?.[1]?.body).toBe(
      JSON.stringify({ price: '35.00', product_id: null }),
    );
  });

  it('rejects an invalid price without calling the API', async () => {
    const fetchMock = stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByText('ACUCAR DE COCO');

    const card = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('ACUCAR DE COCO'))!;
    await user.type(within(card).getByLabelText('Preço'), 'abc');
    await user.click(
      within(card).getByRole('button', { name: 'Salvar item' }),
    );

    expect(
      await screen.findByText('Informe um valor válido (ex.: 32,00).'),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH'),
    ).toHaveLength(0);
  });

  it('confirms the import and shows the comparison', async () => {
    const confirmed = buildImportDetail({
      status: 'COMPLETED',
      valid_count: 1,
      pending_count: 0,
      confirmed_at: '2026-11-01T11:00:00Z',
      items: [
        buildImportItem({
          status: 'VALID',
          recorded: true,
          issues: [],
          product_id: 1,
          product_name: 'Açúcar de coco',
          suggested_product_id: null,
          suggested_product_name: null,
          comparison: {
            classification: 'INCREASED',
            previous_price: '32.00',
            current_price: '35.00',
            difference: '3.00',
            variation_percent: '9.38',
          },
        }),
      ],
    });
    stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/confirm' && init?.method === 'POST') {
        return jsonResponse(confirmed);
      }
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByText('Aguardando revisão');

    await user.click(
      screen.getByRole('button', { name: 'Confirmar importação' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Comparação de preços' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Concluída')).toBeInTheDocument();
    expect(screen.getByLabelText('Aumentou +9,38%')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Importação confirmada.',
    );
  });

  it('shows the API message when confirmation fails', async () => {
    stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/confirm' && init?.method === 'POST') {
        return jsonResponse(
          { error: { code: 'invalid_status', message: 'Importação já confirmada.' } },
          409,
        );
      }
      if (url === '/api/imports/imp-1') return jsonResponse(buildImportDetail());
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByText('Aguardando revisão');

    await user.click(
      screen.getByRole('button', { name: 'Confirmar importação' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Importação já confirmada.',
    );
  });
});

describe('ImportDetailPage result', () => {
  it('shows the classification summary, comparison and absent items', async () => {
    const detail = buildImportDetail({
      status: 'COMPLETED',
      valid_count: 2,
      pending_count: 0,
      items: [
        buildImportItem({
          status: 'VALID',
          recorded: true,
          issues: [],
          product_id: 1,
          product_name: 'Açúcar de coco',
          auto_linked: true,
          suggested_product_id: null,
          suggested_product_name: null,
          comparison: comparison('INCREASED'),
        }),
        buildImportItem({
          id: 2,
          supplier_reference: '1078',
          description: 'CHA DE HIBISCO 100G',
          status: 'VALID',
          recorded: true,
          issues: [],
          price: '14.00',
          product_id: 2,
          product_name: 'Chá de hibisco 100g',
          suggested_product_id: null,
          suggested_product_name: null,
          comparison: comparison('NEW', { current_price: '14.00' }),
        }),
      ],
      absent_items: [
        {
          supplier_item_id: 9,
          supplier_reference: '1077',
          description: 'DOCANTE STEVIA',
          presentation: 'UNIDADE',
          unit: 'UN',
          product_id: 2,
          product_name: 'Adoçante stevia',
          last_price: '78.00',
          last_reference_date: '2026-11-01',
        },
      ],
    });
    stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1') return jsonResponse(detail);
      return undefined;
    });

    renderDetail();

    expect(
      await screen.findByRole('heading', { name: 'Resumo por classificação' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Aumentou +9,38%')).toBeInTheDocument();
    expect(screen.getByLabelText('Novo R$ 14,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 35,00')).toBeInTheDocument();
    expect(screen.getAllByText('+9,38%').length).toBeGreaterThan(0);

    expect(
      screen.getByRole('heading', { name: 'Itens ausentes neste arquivo' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1077 · DOCANTE STEVIA')).toBeInTheDocument();
    expect(screen.getByText('R$ 78,00')).toBeInTheDocument();
    expect(screen.getAllByText('01/11/2026').length).toBeGreaterThan(0);
  });

  it('registers a pending item and updates the comparison', async () => {
    const pending = buildImportDetail({
      status: 'PARTIAL',
      valid_count: 0,
      pending_count: 1,
      items: [
        buildImportItem({
          price: null,
        }),
      ],
    });
    const updatedItem = buildImportItem({
      status: 'VALID',
      issues: [],
      price: '20.00',
      product_id: 1,
      product_name: 'Açúcar de coco',
      suggested_product_id: null,
      suggested_product_name: null,
    });
    const resolved = buildImportDetail({
      status: 'COMPLETED',
      valid_count: 1,
      pending_count: 0,
      items: [
        buildImportItem({
          status: 'VALID',
          recorded: true,
          issues: [],
          price: '20.00',
          product_id: 1,
          product_name: 'Açúcar de coco',
          suggested_product_id: null,
          suggested_product_name: null,
          comparison: comparison('NEW', { current_price: '20.00' }),
        }),
      ],
    });
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/items/1' && init?.method === 'PATCH') {
        return jsonResponse(updatedItem);
      }
      if (url === '/api/imports/imp-1/items/1/resolve' && init?.method === 'POST') {
        return jsonResponse(resolved);
      }
      if (url === '/api/imports/imp-1') return jsonResponse(pending);
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByRole('heading', { name: 'Pendências' });

    const summaryList = screen.getByRole('list', {
      name: 'Resumo por classificação',
    });
    const pendingSummary = within(summaryList)
      .getAllByRole('listitem')
      .find((item) => item.textContent?.includes('Pendente'))!;
    expect(pendingSummary).toHaveTextContent('1');

    const card = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('ACUCAR DE COCO'))!;
    const price = within(card).getByLabelText('Preço');
    await user.type(price, '20,00');
    await user.selectOptions(within(card).getByLabelText('Produto'), '1');
    await user.click(within(card).getByRole('button', { name: 'Registrar' }));

    expect(await screen.findByText('Item registrado.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Comparação de preços' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Novo R$ 20,00')).toBeInTheDocument();

    const patch = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'PATCH',
    );
    expect(patch?.[1]?.body).toBe(
      JSON.stringify({ price: '20.00', product_id: 1 }),
    );
    expect(
      fetchMock.mock.calls.some(([url, init]) =>
        String(url).endsWith('/resolve') && init?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('does not register an item that is still pending', async () => {
    stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/items/1' && init?.method === 'PATCH') {
        return jsonResponse(buildImportItem());
      }
      if (url === '/api/imports/imp-1') {
        return jsonResponse(
          buildImportDetail({
            status: 'PARTIAL',
            items: [
              buildImportItem({
                price: null,
                comparison: comparison('PENDING'),
              }),
            ],
          }),
        );
      }
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByRole('heading', { name: 'Pendências' });

    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    expect(
      await screen.findByText(
        'Corrija o preço e associe um produto antes de registrar.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the superseded message when the item was replaced', async () => {
    stubFetch((url, init) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1/items/1' && init?.method === 'PATCH') {
        return jsonResponse(
          buildImportItem({
            status: 'VALID',
            issues: [],
            product_id: 1,
            product_name: 'Açúcar de coco',
            suggested_product_id: null,
            suggested_product_name: null,
          }),
        );
      }
      if (url === '/api/imports/imp-1/items/1/resolve' && init?.method === 'POST') {
        return jsonResponse(
          {
            error: {
              code: 'superseded_by_later_import',
              message: 'Item substituído.',
            },
          },
          409,
        );
      }
      if (url === '/api/imports/imp-1') {
        return jsonResponse(
          buildImportDetail({
            status: 'PARTIAL',
            items: [
              buildImportItem({
                price: null,
                comparison: comparison('PENDING'),
              }),
            ],
          }),
        );
      }
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();
    await screen.findByRole('heading', { name: 'Pendências' });

    const card = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('ACUCAR DE COCO'))!;
    await user.type(within(card).getByLabelText('Preço'), '20,00');
    await user.selectOptions(within(card).getByLabelText('Produto'), '1');
    await user.click(within(card).getByRole('button', { name: 'Registrar' }));

    expect(
      await screen.findByText(
        'Este item foi substituído por uma importação posterior.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the failure reason of a failed import', async () => {
    stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1') {
        return jsonResponse(
          buildImportDetail({
            status: 'FAILED',
            items: [],
            item_count: 0,
            pending_count: 0,
            error_code: 'layout_mismatch',
            error_message: 'Layout não reconhecido para o fornecedor.',
          }),
        );
      }
      return undefined;
    });

    renderDetail();

    expect(await screen.findByText('Falhou')).toBeInTheDocument();
    expect(
      screen.getByText('Layout não reconhecido para o fornecedor.'),
    ).toBeInTheDocument();
  });

  it('shows a load error and retries', async () => {
    let calls = 0;
    stubFetch((url) => {
      if (url === '/api/products') return jsonResponse([product]);
      if (url === '/api/imports/imp-1') {
        calls += 1;
        return calls === 1
          ? jsonResponse({ error: { code: 'unknown_error', message: 'x' } }, 500)
          : jsonResponse(buildImportDetail());
      }
      return undefined;
    });
    const user = userEvent.setup();

    renderDetail();

    expect(
      await screen.findByText('Não foi possível carregar a importação.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Aguardando revisão')).toBeInTheDocument();
  });
});
