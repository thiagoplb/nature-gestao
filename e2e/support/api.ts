import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { APIRequestContext, APIResponse } from '@playwright/test';

export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export type LayoutCode = 'supplier_1_ref_unit_bale' | 'supplier_2_wholesale_retail';

export type Classification =
  | 'INCREASED'
  | 'DECREASED'
  | 'UNCHANGED'
  | 'NEW'
  | 'PENDING';

export type ImportStatus =
  | 'AWAITING_REVIEW'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED';

export type ImportItemStatus = 'VALID' | 'PENDING';

export type IssueCode =
  | 'missing_price'
  | 'zero_price'
  | 'invalid_price'
  | 'unlinked'
  | 'duplicated_in_file';

export interface Layout {
  code: LayoutCode;
  label: string;
}

export interface ProductInput {
  code: string;
  name: string;
  category: string | null;
  unit: string;
  purchase_price: string | null;
  sale_price: string | null;
  stock_current?: string;
  stock_minimum?: string;
  status?: ProductStatus;
}

export interface Product extends ProductInput {
  id: number;
}

export interface SupplierInput {
  name: string;
  tax_id: string | null;
  layout_code: LayoutCode;
}

export interface Supplier extends SupplierInput {
  id: number;
}

export interface Comparison {
  classification: Classification;
  previous_price: string | null;
  current_price: string | null;
  difference: string | null;
  variation_percent: string | null;
}

export interface ImportSummary {
  id: string;
  supplier_id: number;
  supplier_name: string;
  file_name: string;
  file_hash: string;
  reference_date: string;
  status: ImportStatus;
  item_count: number;
  valid_count: number;
  pending_count: number;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  confirmed_at: string | null;
}

export interface ImportItem {
  id: number;
  line_number: number;
  page_number: number;
  supplier_reference: string | null;
  description: string;
  unit: string | null;
  presentation: string;
  quantity: string | null;
  price: string | null;
  status: ImportItemStatus;
  issues: IssueCode[];
  product_id: number | null;
  product_name: string | null;
  auto_linked: boolean;
  suggested_product_id: number | null;
  suggested_product_name: string | null;
  recorded: boolean;
  comparison: Comparison | null;
}

export interface AbsentItem {
  supplier_item_id: number;
  supplier_reference: string | null;
  description: string;
  presentation: string;
  unit: string | null;
  product_id: number | null;
  product_name: string | null;
  last_price: string;
  last_reference_date: string;
}

export interface ImportDetail extends ImportSummary {
  items: ImportItem[];
  absent_items: AbsentItem[];
}

export interface PriceHistoryEntry {
  id: number;
  import_id: string;
  reference_date: string;
  recorded_at: string;
  supplier_id: number;
  supplier_name: string;
  supplier_reference: string | null;
  description: string;
  presentation: string;
  unit: string | null;
  product_id: number;
  product_name: string;
  price: string;
  previous_price: string | null;
  difference: string | null;
  variation_percent: string | null;
  classification: Classification;
}

export interface ImportItemPatch {
  price?: string | null;
  product_id?: number | null;
}

export interface PriceHistoryFilters {
  productId?: number;
  supplierId?: number;
  importId?: string;
}

export interface ImportUpload {
  supplierId: number;
  referenceDate?: string;
  fileName: string;
}

export function samplePdfPath(fileName: string): string {
  return resolve(__dirname, '..', '..', 'samples', fileName);
}

export function uniqueToken(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function postJson<T>(
  request: APIRequestContext,
  path: string,
  data: unknown,
): Promise<T> {
  const response = await request.post(path, { data });
  if (!response.ok()) {
    throw new Error(
      `POST ${path} failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

export function createProductViaApi(
  request: APIRequestContext,
  input: ProductInput,
): Promise<Product> {
  return postJson<Product>(request, '/api/products', input);
}

export function createSupplierViaApi(
  request: APIRequestContext,
  input: SupplierInput,
): Promise<Supplier> {
  return postJson<Supplier>(request, '/api/suppliers', input);
}

export async function getLayoutLabel(
  request: APIRequestContext,
  code: LayoutCode,
): Promise<string> {
  const response = await request.get('/api/layouts');
  if (!response.ok()) {
    throw new Error(
      `GET /api/layouts failed with ${response.status()}: ${await response.text()}`,
    );
  }
  const layouts = (await response.json()) as Layout[];
  const layout = layouts.find((candidate) => candidate.code === code);
  if (!layout) {
    throw new Error(`layout ${code} not returned by GET /api/layouts`);
  }
  return layout.label;
}

async function getJson<T>(
  request: APIRequestContext,
  path: string,
): Promise<T> {
  const response = await request.get(path);
  if (!response.ok()) {
    throw new Error(
      `GET ${path} failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

export function listProductsViaApi(
  request: APIRequestContext,
  query?: string,
): Promise<Product[]> {
  const suffix = query ? `?q=${encodeURIComponent(query)}` : '';
  return getJson<Product[]>(request, `/api/products${suffix}`);
}

export function getProductViaApi(
  request: APIRequestContext,
  id: number,
): Promise<Product> {
  return getJson<Product>(request, `/api/products/${id}`);
}

export function listSuppliersViaApi(
  request: APIRequestContext,
): Promise<Supplier[]> {
  return getJson<Supplier[]>(request, '/api/suppliers');
}

export function uploadImport(
  request: APIRequestContext,
  upload: ImportUpload,
): Promise<APIResponse> {
  return request.post('/api/imports', {
    multipart: {
      supplier_id: String(upload.supplierId),
      ...(upload.referenceDate
        ? { reference_date: upload.referenceDate }
        : {}),
      file: {
        name: upload.fileName,
        mimeType: 'application/pdf',
        buffer: readFileSync(samplePdfPath(upload.fileName)),
      },
    },
  });
}

export async function uploadImportOk(
  request: APIRequestContext,
  upload: ImportUpload,
): Promise<ImportDetail> {
  const response = await uploadImport(request, upload);
  if (response.status() !== 201) {
    throw new Error(
      `POST /api/imports failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as ImportDetail;
}

export function listImportsViaApi(
  request: APIRequestContext,
  supplierId?: number,
): Promise<ImportSummary[]> {
  const suffix =
    supplierId === undefined ? '' : `?supplier_id=${supplierId}`;
  return getJson<ImportSummary[]>(request, `/api/imports${suffix}`);
}

export function getImportViaApi(
  request: APIRequestContext,
  importId: string,
): Promise<ImportDetail> {
  return getJson<ImportDetail>(request, `/api/imports/${importId}`);
}

export async function patchImportItemViaApi(
  request: APIRequestContext,
  importId: string,
  itemId: number,
  patch: ImportItemPatch,
): Promise<ImportItem> {
  const response = await request.patch(
    `/api/imports/${importId}/items/${itemId}`,
    { data: patch },
  );
  if (!response.ok()) {
    throw new Error(
      `PATCH /api/imports/${importId}/items/${itemId} failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as ImportItem;
}

export async function confirmImportViaApi(
  request: APIRequestContext,
  importId: string,
): Promise<ImportDetail> {
  const response = await request.post(`/api/imports/${importId}/confirm`);
  if (!response.ok()) {
    throw new Error(
      `POST /api/imports/${importId}/confirm failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as ImportDetail;
}

export async function resolveImportItemViaApi(
  request: APIRequestContext,
  importId: string,
  itemId: number,
): Promise<ImportDetail> {
  const response = await request.post(
    `/api/imports/${importId}/items/${itemId}/resolve`,
  );
  if (!response.ok()) {
    throw new Error(
      `POST /api/imports/${importId}/items/${itemId}/resolve failed with ${response.status()}: ${await response.text()}`,
    );
  }
  return (await response.json()) as ImportDetail;
}

export function listPriceHistoryViaApi(
  request: APIRequestContext,
  filters: PriceHistoryFilters = {},
): Promise<PriceHistoryEntry[]> {
  const params = new URLSearchParams();
  if (filters.productId !== undefined) {
    params.set('product_id', String(filters.productId));
  }
  if (filters.supplierId !== undefined) {
    params.set('supplier_id', String(filters.supplierId));
  }
  if (filters.importId !== undefined) {
    params.set('import_id', filters.importId);
  }
  const query = params.toString();
  return getJson<PriceHistoryEntry[]>(
    request,
    `/api/price-history${query === '' ? '' : `?${query}`}`,
  );
}
