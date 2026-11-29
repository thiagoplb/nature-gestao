import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  confirmImport,
  createImport,
  createProduct,
  createSupplier,
  getImport,
  getProduct,
  getSupplier,
  listImports,
  listLayouts,
  listPriceHistory,
  listProducts,
  listSuppliers,
  patchImportItem,
  resolveImportItem,
  updateProduct,
} from './client';
import type { ProductInput } from './types';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function mockFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const productInput: ProductInput = {
  code: 'ACU-001',
  name: 'Açúcar de coco',
  category: null,
  unit: 'KG',
  purchase_price: null,
  sale_price: '50.00',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client requests', () => {
  it('lists products without a search term', async () => {
    const fetchMock = mockFetch(jsonResponse([{ id: 1 }]));

    const products = await listProducts();

    expect(fetchMock).toHaveBeenCalledWith('/api/products', undefined);
    expect(products).toEqual([{ id: 1 }]);
  });

  it('lists products with a search term and skips empty ones', async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await listProducts('açúcar');
    await listProducts('');

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/products?q=a%C3%A7%C3%BAcar',
      undefined,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/products', undefined);
  });

  it('creates a product as JSON', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 1 }, 201));

    await createProduct(productInput);

    expect(fetchMock).toHaveBeenCalledWith('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productInput),
    });
  });

  it('updates and fetches a single product', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 7 }));

    await updateProduct(7, productInput);
    await getProduct(7);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/products/7',
      expect.objectContaining({ method: 'PUT' }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/products/7', undefined);
  });

  it('lists layouts, suppliers and a supplier by id', async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await listLayouts();
    await listSuppliers();
    await createSupplier({
      name: 'Fornecedor 1',
      tax_id: null,
      layout_code: 'supplier_1_ref_unit_bale',
    });
    await getSupplier(3);

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/layouts', undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/suppliers', undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/suppliers',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/suppliers/3', undefined);
  });
});

describe('imports requests', () => {
  it('uploads a PDF with supplier and reference date', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 'import-1' }, 201));
    const file = new File(['pdf'], 'Fornecedor_1.pdf', {
      type: 'application/pdf',
    });

    await createImport({
      supplierId: 3,
      referenceDate: '2026-11-01',
      file,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const form = init.body as FormData;

    expect(url).toBe('/api/imports');
    expect(init.method).toBe('POST');
    expect(init.headers).toBeUndefined();
    expect(form.get('supplier_id')).toBe('3');
    expect(form.get('reference_date')).toBe('2026-11-01');
    expect(form.get('file')).toBe(file);
  });

  it('uploads a PDF without a reference date', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 'import-2' }, 201));

    await createImport({
      supplierId: 3,
      file: new File(['pdf'], 'Fornecedor_1.pdf'),
    });

    const form = fetchMock.mock.calls[0][1].body as FormData;
    expect(form.get('reference_date')).toBeNull();
  });

  it('lists imports with an optional supplier filter', async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await listImports(5);
    await listImports();

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/imports?supplier_id=5',
      undefined,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/imports', undefined);
  });

  it('fetches, patches, confirms and resolves an import', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 'abc' }));

    await getImport('abc');
    await patchImportItem('abc', 9, { price: '32.00', product_id: null });
    await confirmImport('abc');
    await resolveImportItem('abc', 9);

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/imports/abc', undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/imports/abc/items/9',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price: '32.00', product_id: null }),
      },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/imports/abc/confirm',
      { method: 'POST' },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      '/api/imports/abc/items/9/resolve',
      { method: 'POST' },
    );
  });

  it('lists price history with combined filters', async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await listPriceHistory({ productId: 1, supplierId: 2, importId: 'abc' });
    await listPriceHistory();

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/price-history?product_id=1&supplier_id=2&import_id=abc',
      undefined,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/price-history',
      undefined,
    );
  });
});

describe('error parsing', () => {
  it('throws ApiError with code, message and details from the API', async () => {
    mockFetch(
      jsonResponse(
        {
          error: {
            code: 'duplicate_file',
            message: 'Arquivo já importado.',
            details: { existing_import_id: 'abc' },
          },
        },
        409,
      ),
    );

    const error = await createProduct(productInput).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'duplicate_file',
      message: 'Arquivo já importado.',
      details: { existing_import_id: 'abc' },
    });
  });

  it('falls back to a default message when the API omits it', async () => {
    mockFetch(jsonResponse({ error: { code: 'not_found' } }, 404));

    const error = await getProduct(1).catch((caught) => caught);

    expect(error).toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'Não foi possível completar a operação.',
      details: {},
    });
  });

  it('maps unknown error bodies to unknown_error', async () => {
    mockFetch(jsonResponse({ message: 'boom' }, 500));

    const error = await getSupplier(1).catch((caught) => caught);

    expect(error).toMatchObject({ status: 500, code: 'unknown_error' });
  });

  it('maps non JSON error responses to unknown_error', async () => {
    mockFetch({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('not json');
      },
    } as unknown as Response);

    const error = await listLayouts().catch((caught) => caught);

    expect(error).toMatchObject({
      status: 502,
      code: 'unknown_error',
      message: 'Não foi possível completar a operação.',
    });
  });
});
