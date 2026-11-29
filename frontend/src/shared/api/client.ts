import type {
  ImportDetail,
  ImportItem,
  ImportItemPatch,
  ImportSummary,
  Layout,
  PriceHistoryEntry,
  PriceHistoryFilters,
  Product,
  ProductInput,
  Supplier,
  SupplierInput,
} from './types';

const API_BASE = '/api';
const FALLBACK_MESSAGE = 'Não foi possível completar a operação.';

type QueryValue = string | number | null | undefined;

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query === '' ? '' : `?${query}`;
}

async function parseError(response: Response): Promise<ApiError> {
  const body = await response.json().catch((): ErrorBody => ({}));
  if (body.error && body.error.code) {
    return new ApiError(
      response.status,
      body.error.code,
      body.error.message ?? FALLBACK_MESSAGE,
      body.error.details,
    );
  }
  return new ApiError(response.status, 'unknown_error', FALLBACK_MESSAGE);
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as T;
}

function jsonInit(
  method: 'POST' | 'PUT' | 'PATCH',
  body: unknown,
): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function listLayouts(): Promise<Layout[]> {
  return send<Layout[]>('/layouts');
}

export function listProducts(q?: string): Promise<Product[]> {
  return send<Product[]>(`/products${buildQuery({ q })}`);
}

export function getProduct(id: number): Promise<Product> {
  return send<Product>(`/products/${id}`);
}

export function createProduct(input: ProductInput): Promise<Product> {
  return send<Product>('/products', jsonInit('POST', input));
}

export function updateProduct(
  id: number,
  input: ProductInput,
): Promise<Product> {
  return send<Product>(`/products/${id}`, jsonInit('PUT', input));
}

export function listSuppliers(): Promise<Supplier[]> {
  return send<Supplier[]>('/suppliers');
}

export function getSupplier(id: number): Promise<Supplier> {
  return send<Supplier>(`/suppliers/${id}`);
}

export function createSupplier(input: SupplierInput): Promise<Supplier> {
  return send<Supplier>('/suppliers', jsonInit('POST', input));
}

export interface ImportUpload {
  supplierId: number;
  referenceDate?: string;
  file: File;
}

export function createImport(upload: ImportUpload): Promise<ImportDetail> {
  const form = new FormData();
  form.append('supplier_id', String(upload.supplierId));
  if (upload.referenceDate) {
    form.append('reference_date', upload.referenceDate);
  }
  form.append('file', upload.file);
  return send<ImportDetail>('/imports', { method: 'POST', body: form });
}

export function listImports(supplierId?: number): Promise<ImportSummary[]> {
  return send<ImportSummary[]>(
    `/imports${buildQuery({ supplier_id: supplierId })}`,
  );
}

export function getImport(id: string): Promise<ImportDetail> {
  return send<ImportDetail>(`/imports/${id}`);
}

export function patchImportItem(
  importId: string,
  itemId: number,
  patch: ImportItemPatch,
): Promise<ImportItem> {
  return send<ImportItem>(
    `/imports/${importId}/items/${itemId}`,
    jsonInit('PATCH', patch),
  );
}

export function confirmImport(id: string): Promise<ImportDetail> {
  return send<ImportDetail>(`/imports/${id}/confirm`, { method: 'POST' });
}

export function resolveImportItem(
  importId: string,
  itemId: number,
): Promise<ImportDetail> {
  return send<ImportDetail>(`/imports/${importId}/items/${itemId}/resolve`, {
    method: 'POST',
  });
}

export function listPriceHistory(
  filters: PriceHistoryFilters = {},
): Promise<PriceHistoryEntry[]> {
  return send<PriceHistoryEntry[]>(
    `/price-history${buildQuery({
      product_id: filters.productId,
      supplier_id: filters.supplierId,
      import_id: filters.importId,
    })}`,
  );
}
