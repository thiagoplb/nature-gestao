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

export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export type LayoutCode =
  | 'supplier_1_ref_unit_bale'
  | 'supplier_2_wholesale_retail';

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

export interface Product {
  id: number;
  code: string;
  name: string;
  category: string | null;
  unit: string;
  purchase_price: string | null;
  sale_price: string | null;
  stock_current: string;
  stock_minimum: string;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

export interface SupplierInput {
  name: string;
  tax_id: string | null;
  layout_code: LayoutCode;
}

export interface Supplier extends SupplierInput {
  id: number;
  created_at: string;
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

export interface Comparison {
  classification: Classification;
  previous_price: string | null;
  current_price: string | null;
  difference: string | null;
  variation_percent: string | null;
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
