import type {
  ImportDetail,
  ImportItem,
  ImportSummary,
  PriceHistoryEntry,
  Product,
  Supplier,
} from '../../shared/api/types';

export const product: Product = {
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

export const supplier: Supplier = {
  id: 1,
  name: 'Fornecedor 1',
  tax_id: null,
  layout_code: 'supplier_1_ref_unit_bale',
  created_at: '2026-11-01T10:00:00Z',
};

export function buildImportSummary(
  overrides: Partial<ImportSummary> = {},
): ImportSummary {
  return {
    id: 'imp-1',
    supplier_id: 1,
    supplier_name: 'Fornecedor 1',
    file_name: 'Fornecedor_1.pdf',
    file_hash: 'hash-1',
    reference_date: '2026-11-01',
    status: 'AWAITING_REVIEW',
    item_count: 1,
    valid_count: 0,
    pending_count: 1,
    error_code: null,
    error_message: null,
    created_at: '2026-11-01T10:00:00Z',
    confirmed_at: null,
    ...overrides,
  };
}

export function buildImportItem(
  overrides: Partial<ImportItem> = {},
): ImportItem {
  return {
    id: 1,
    line_number: 2,
    page_number: 1,
    supplier_reference: '1076',
    description: 'ACUCAR DE COCO',
    unit: 'KG',
    presentation: 'UNIDADE',
    quantity: null,
    price: '32.00',
    status: 'PENDING',
    issues: ['unlinked'],
    product_id: null,
    product_name: null,
    auto_linked: false,
    suggested_product_id: 1,
    suggested_product_name: 'Açúcar de coco',
    recorded: false,
    comparison: null,
    ...overrides,
  };
}

export function buildImportDetail(
  overrides: Partial<ImportDetail> = {},
): ImportDetail {
  return {
    ...buildImportSummary(),
    items: [buildImportItem()],
    absent_items: [],
    ...overrides,
  };
}

export function buildPriceEntry(
  overrides: Partial<PriceHistoryEntry> = {},
): PriceHistoryEntry {
  return {
    id: 1,
    import_id: 'imp-1',
    reference_date: '2026-11-01',
    recorded_at: '2026-11-01T10:00:00Z',
    supplier_id: 1,
    supplier_name: 'Fornecedor 1',
    supplier_reference: '1076',
    description: 'ACUCAR DE COCO',
    presentation: 'UNIDADE',
    unit: 'KG',
    product_id: 1,
    product_name: 'Açúcar de coco',
    price: '32.00',
    previous_price: null,
    difference: null,
    variation_percent: null,
    classification: 'NEW',
    ...overrides,
  };
}
