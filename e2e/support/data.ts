import type { ProductInput, SupplierInput } from './api';
import { uniqueToken } from './api';

export function buildProductInput(
  overrides: Partial<ProductInput> = {},
): ProductInput {
  const token = uniqueToken('E2E');
  return {
    code: token,
    name: `Produto ${token}`,
    category: 'Alimentos',
    unit: 'KG',
    purchase_price: '32.00',
    sale_price: '50.00',
    stock_current: '0',
    stock_minimum: '0',
    status: 'ACTIVE',
    ...overrides,
  };
}

export function buildSupplierInput(
  overrides: Partial<SupplierInput> = {},
): SupplierInput {
  const token = uniqueToken('E2E');
  return {
    name: `Fornecedor ${token}`,
    tax_id: null,
    layout_code: 'supplier_1_ref_unit_bale',
    ...overrides,
  };
}
