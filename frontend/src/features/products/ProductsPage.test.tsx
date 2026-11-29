import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Product } from '../../shared/api/types';
import { jsonResponse, stubFetch } from '../../test/support/http';
import ProductsPage from './ProductsPage';

const product: Product = {
  id: 1,
  code: 'ACU-001',
  name: 'Açúcar de coco',
  category: 'Natural',
  unit: 'KG',
  purchase_price: '32.00',
  sale_price: '50.00',
  stock_current: '10.000',
  stock_minimum: '2.000',
  status: 'ACTIVE',
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

function errorBody(code: string, message: string, details: unknown = {}) {
  return { error: { code, message, details } };
}

describe('ProductsPage', () => {
  it('shows loading and then the product list', async () => {
    stubFetch(() =>
      jsonResponse([
        product,
        {
          ...product,
          id: 2,
          code: 'CAM-001',
          name: 'Camomila 50g',
          purchase_price: '22.00',
          sale_price: '33.00',
          status: 'INACTIVE',
        },
      ]),
    );

    render(<ProductsPage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando produtos…',
    );

    expect(await screen.findByText('Açúcar de coco')).toBeInTheDocument();
    expect(screen.getByText('ACU-001')).toBeInTheDocument();
    expect(screen.getByText('R$ 32,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 50,00')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getByText('Inativo')).toBeInTheDocument();
  });

  it('shows the empty state when there are no products', async () => {
    stubFetch(() => jsonResponse([]));

    render(<ProductsPage />);

    expect(
      await screen.findByText('Nenhum produto cadastrado.'),
    ).toBeInTheDocument();
  });

  it('searches products and shows the empty search state', async () => {
    const fetchMock = stubFetch((url) =>
      url === '/api/products?q=cha'
        ? jsonResponse([])
        : jsonResponse([product]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Açúcar de coco');

    await user.type(screen.getByLabelText('Buscar'), 'cha');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(
      await screen.findByText('Nenhum produto encontrado para a busca.'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/products?q=cha', undefined);
  });

  it('shows a load error and retries', async () => {
    let calls = 0;
    stubFetch(() => {
      calls += 1;
      return calls === 1
        ? jsonResponse(errorBody('unknown_error', 'boom'), 500)
        : jsonResponse([product]);
    });
    const user = userEvent.setup();

    render(<ProductsPage />);

    expect(
      await screen.findByText('Não foi possível carregar os produtos.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Açúcar de coco')).toBeInTheDocument();
  });

  it('creates a product and shows it in the list', async () => {
    const created: Product = {
      ...product,
      id: 2,
      code: 'CHA-001',
      name: 'Chá de hibisco',
      category: 'Chás',
      unit: 'UN',
      purchase_price: '14.00',
      sale_price: '25.00',
    };
    const fetchMock = stubFetch((url, init) =>
      url === '/api/products' && init?.method === 'POST'
        ? jsonResponse(created, 201)
        : jsonResponse([product]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Açúcar de coco');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'CHA-001');
    await user.type(screen.getByLabelText('Nome'), 'Chá de hibisco');
    await user.type(screen.getByLabelText('Categoria'), 'Chás');
    await user.type(screen.getByLabelText('Unidade'), 'UN');
    await user.type(screen.getByLabelText('Preço de compra'), '14,00');
    await user.type(screen.getByLabelText('Preço de venda'), '25,00');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Produto criado com sucesso.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Chá de hibisco')).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    );
    expect(postCall?.[1]?.body).toBe(
      JSON.stringify({
        code: 'CHA-001',
        name: 'Chá de hibisco',
        category: 'Chás',
        unit: 'UN',
        purchase_price: '14.00',
        sale_price: '25.00',
        stock_current: '0',
        stock_minimum: '0',
        status: 'ACTIVE',
      }),
    );
  });

  it('validates required fields before saving', async () => {
    const fetchMock = stubFetch(() => jsonResponse([]));
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Informe o código.')).toBeInTheDocument();
    expect(screen.getByText('Informe o nome.')).toBeInTheDocument();
    expect(screen.getByText('Informe a unidade.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid price before saving', async () => {
    stubFetch(() => jsonResponse([]));
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'ACU-001');
    await user.type(screen.getByLabelText('Nome'), 'Açúcar de coco');
    await user.type(screen.getByLabelText('Unidade'), 'KG');
    await user.type(screen.getByLabelText('Preço de compra'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Informe um valor válido (ex.: 32,00).'),
    ).toBeInTheDocument();
  });

  it('keeps the form open with a field error when the code is duplicated', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(errorBody('duplicate_code', 'Código já existe.'), 409)
        : jsonResponse([]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'ACU-001');
    await user.type(screen.getByLabelText('Nome'), 'Açúcar de coco');
    await user.type(screen.getByLabelText('Unidade'), 'KG');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Já existe um produto com este código.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Código')).toHaveValue('ACU-001');
    expect(
      screen.getByRole('heading', { name: 'Novo produto' }),
    ).toBeInTheDocument();
  });

  it('maps server validation fields to the form', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(
            errorBody('validation_error', 'Dados inválidos.', {
              fields: { code: 'Código inválido.' },
            }),
            422,
          )
        : jsonResponse([]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'ACU-001');
    await user.type(screen.getByLabelText('Nome'), 'Açúcar de coco');
    await user.type(screen.getByLabelText('Unidade'), 'KG');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Código inválido.')).toBeInTheDocument();
  });

  it('shows the API message when there are no field errors', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(errorBody('unknown_error', 'Falha inesperada.'), 500)
        : jsonResponse([]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'ACU-001');
    await user.type(screen.getByLabelText('Nome'), 'Açúcar de coco');
    await user.type(screen.getByLabelText('Unidade'), 'KG');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha inesperada.',
    );
  });

  it('shows a generic message when the request fails', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST' ? undefined : jsonResponse([]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    await user.type(screen.getByLabelText('Código'), 'ACU-001');
    await user.type(screen.getByLabelText('Nome'), 'Açúcar de coco');
    await user.type(screen.getByLabelText('Unidade'), 'KG');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar o produto.',
    );
  });

  it('edits a product with brazilian formatted values', async () => {
    const updated: Product = { ...product, name: 'Açúcar mascavo' };
    const fetchMock = stubFetch((url, init) =>
      url === '/api/products/1' && init?.method === 'PUT'
        ? jsonResponse(updated)
        : jsonResponse([product]),
    );
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Açúcar de coco');

    await user.click(
      screen.getByRole('button', { name: 'Editar Açúcar de coco' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Editar produto' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Preço de compra')).toHaveValue('32,00');

    const name = screen.getByLabelText('Nome');
    await user.clear(name);
    await user.type(name, 'Açúcar mascavo');
    const stockCurrent = screen.getByLabelText('Estoque atual');
    await user.clear(stockCurrent);
    await user.type(stockCurrent, '5,5');
    await user.selectOptions(screen.getByLabelText('Status'), 'INACTIVE');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Produto atualizado com sucesso.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Açúcar mascavo')).toBeInTheDocument();
    const putCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'PUT',
    );
    expect(putCall?.[1]?.body).toBe(
      JSON.stringify({
        code: 'ACU-001',
        name: 'Açúcar mascavo',
        category: 'Natural',
        unit: 'KG',
        purchase_price: '32.00',
        sale_price: '50.00',
        stock_current: '5.5',
        stock_minimum: '2.000',
        status: 'INACTIVE',
      }),
    );
  });

  it('closes the form on cancel', async () => {
    stubFetch(() => jsonResponse([]));
    const user = userEvent.setup();

    render(<ProductsPage />);
    await screen.findByText('Nenhum produto cadastrado.');

    await user.click(screen.getByRole('button', { name: 'Novo produto' }));
    expect(
      screen.getByRole('heading', { name: 'Novo produto' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(
      screen.queryByRole('heading', { name: 'Novo produto' }),
    ).not.toBeInTheDocument();
  });
});
