import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Layout, Supplier } from '../../shared/api/types';
import { jsonResponse, stubFetch } from '../../test/support/http';
import SupplierForm from './SupplierForm';
import SuppliersPage from './SuppliersPage';

const layouts: Layout[] = [
  {
    code: 'supplier_1_ref_unit_bale',
    label: 'Fornecedor 1 — Ref., Unidade, Preço KG/Fardo',
  },
  {
    code: 'supplier_2_wholesale_retail',
    label: 'Fornecedor 2 — Atacado/Varejo',
  },
];

const supplier: Supplier = {
  id: 1,
  name: 'Fornecedor 1',
  tax_id: '12.345.678/0001-90',
  layout_code: 'supplier_1_ref_unit_bale',
  created_at: '2026-11-01T10:00:00Z',
};

function errorBody(code: string, message: string) {
  return { error: { code, message, details: {} } };
}

describe('SuppliersPage', () => {
  it('shows loading and then the supplier list with layout labels', async () => {
    stubFetch((url) =>
      url === '/api/suppliers' ? jsonResponse([supplier]) : jsonResponse(layouts),
    );

    render(<SuppliersPage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando fornecedores…',
    );

    expect(await screen.findByText('Fornecedor 1')).toBeInTheDocument();
    expect(screen.getByText('12.345.678/0001-90')).toBeInTheDocument();
    expect(
      screen.getByText('Fornecedor 1 — Ref., Unidade, Preço KG/Fardo'),
    ).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    stubFetch((url) =>
      url === '/api/suppliers' ? jsonResponse([]) : jsonResponse(layouts),
    );

    render(<SuppliersPage />);

    expect(
      await screen.findByText('Nenhum fornecedor cadastrado.'),
    ).toBeInTheDocument();
  });

  it('falls back to the layout code when it is not listed', async () => {
    stubFetch((url) =>
      url === '/api/suppliers' ? jsonResponse([supplier]) : jsonResponse([]),
    );

    render(<SuppliersPage />);

    expect(
      await screen.findByText('supplier_1_ref_unit_bale'),
    ).toBeInTheDocument();
  });

  it('creates a supplier with the selected layout', async () => {
    const created: Supplier = {
      id: 2,
      name: 'Fornecedor 2',
      tax_id: null,
      layout_code: 'supplier_2_wholesale_retail',
      created_at: '2026-11-02T10:00:00Z',
    };
    const fetchMock = stubFetch((url, init) =>
      url === '/api/suppliers' && init?.method === 'POST'
        ? jsonResponse(created, 201)
        : url === '/api/suppliers'
          ? jsonResponse([supplier])
          : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Fornecedor 1');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    await user.type(screen.getByLabelText('Nome'), 'Fornecedor 2');
    await user.selectOptions(
      screen.getByLabelText('Layout'),
      'supplier_2_wholesale_retail',
    );
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Fornecedor criado com sucesso.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fornecedor 2')).toBeInTheDocument();
    expect(screen.getByText('Fornecedor 2 — Atacado/Varejo')).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    );
    expect(postCall?.[1]?.body).toBe(
      JSON.stringify({
        name: 'Fornecedor 2',
        tax_id: null,
        layout_code: 'supplier_2_wholesale_retail',
      }),
    );
  });

  it('requires a name before saving', async () => {
    const fetchMock = stubFetch((url) =>
      url === '/api/suppliers' ? jsonResponse([]) : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Nenhum fornecedor cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Informe o nome.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps the form open when the name is duplicated', async () => {
    stubFetch((url, init) =>
      init?.method === 'POST'
        ? jsonResponse(errorBody('duplicate_name', 'Nome já existe.'), 409)
        : url === '/api/suppliers'
          ? jsonResponse([])
          : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Nenhum fornecedor cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    await user.type(screen.getByLabelText('Nome'), 'Fornecedor 1');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Já existe um fornecedor com este nome.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveValue('Fornecedor 1');
  });

  it('shows the API message for other save errors', async () => {
    stubFetch((url, init) =>
      init?.method === 'POST'
        ? jsonResponse(errorBody('unknown_error', 'Falha inesperada.'), 500)
        : url === '/api/suppliers'
          ? jsonResponse([])
          : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Nenhum fornecedor cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    await user.type(screen.getByLabelText('Nome'), 'Fornecedor 1');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha inesperada.',
    );
  });

  it('shows a generic message when the request fails', async () => {
    stubFetch((url, init) =>
      init?.method === 'POST'
        ? undefined
        : url === '/api/suppliers'
          ? jsonResponse([])
          : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Nenhum fornecedor cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    await user.type(screen.getByLabelText('Nome'), 'Fornecedor 1');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar o fornecedor.',
    );
  });

  it('shows a load error and retries', async () => {
    let supplierCalls = 0;
    stubFetch((url) => {
      if (url === '/api/suppliers') {
        supplierCalls += 1;
        return supplierCalls === 1
          ? jsonResponse(errorBody('unknown_error', 'boom'), 500)
          : jsonResponse([supplier]);
      }
      return jsonResponse(layouts);
    });
    const user = userEvent.setup();

    render(<SuppliersPage />);

    expect(
      await screen.findByText('Não foi possível carregar os fornecedores.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Fornecedor 1')).toBeInTheDocument();
  });

  it('closes the form on cancel', async () => {
    stubFetch((url) =>
      url === '/api/suppliers' ? jsonResponse([]) : jsonResponse(layouts),
    );
    const user = userEvent.setup();

    render(<SuppliersPage />);
    await screen.findByText('Nenhum fornecedor cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo fornecedor' }));
    expect(
      screen.getByRole('heading', { name: 'Novo fornecedor' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(
      screen.queryByRole('heading', { name: 'Novo fornecedor' }),
    ).not.toBeInTheDocument();
  });
});

describe('SupplierForm', () => {
  it('requires a layout when none is available', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    render(
      <SupplierForm layouts={[]} onCancel={vi.fn()} onSaved={onSaved} />,
    );

    await user.type(screen.getByLabelText('Nome'), 'Fornecedor 1');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Selecione um layout.'),
    ).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
