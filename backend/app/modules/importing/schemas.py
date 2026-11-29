from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.shared.types import Price, Quantity


class ImportItemPatch(BaseModel):
    price: Price | None = None
    product_id: int | None = None


class Comparison(BaseModel):
    classification: str
    previous_price: Price | None = None
    current_price: Price | None = None
    difference: Price | None = None
    variation_percent: Price | None = None


class ImportItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    line_number: int
    page_number: int
    supplier_reference: str | None = None
    description: str
    unit: str | None = None
    presentation: str
    quantity: Quantity | None = None
    price: Price | None = None
    status: str
    issues: list[str] = Field(default_factory=list)
    product_id: int | None = None
    product_name: str | None = None
    auto_linked: bool = False
    suggested_product_id: int | None = None
    suggested_product_name: str | None = None
    recorded: bool = False
    comparison: Comparison | None = None


class AbsentItem(BaseModel):
    supplier_item_id: int
    supplier_reference: str | None = None
    description: str
    presentation: str
    unit: str | None = None
    product_id: int | None = None
    product_name: str | None = None
    last_price: Price
    last_reference_date: date


class ImportSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    supplier_id: int
    supplier_name: str = ""
    file_name: str
    file_hash: str
    reference_date: date
    status: str
    item_count: int = 0
    valid_count: int = 0
    pending_count: int = 0
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime
    confirmed_at: datetime | None = None


class ImportDetail(ImportSummary):
    items: list[ImportItem] = Field(default_factory=list)
    absent_items: list[AbsentItem] = Field(default_factory=list)


class PriceHistoryEntry(BaseModel):
    id: int
    import_id: UUID
    reference_date: date
    recorded_at: datetime
    supplier_id: int
    supplier_name: str
    supplier_reference: str | None = None
    description: str
    presentation: str
    unit: str | None = None
    product_id: int
    product_name: str
    price: Price
    previous_price: Price | None = None
    difference: Price | None = None
    variation_percent: Price | None = None
    classification: str
