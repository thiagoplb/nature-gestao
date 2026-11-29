import type { APIRequestContext } from '@playwright/test';

export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export type LayoutCode = 'supplier_1_ref_unit_bale' | 'supplier_2_wholesale_retail';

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
