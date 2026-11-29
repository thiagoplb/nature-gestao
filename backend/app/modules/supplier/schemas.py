from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class LayoutCode(str, Enum):
    SUPPLIER_1_REF_UNIT_BALE = "supplier_1_ref_unit_bale"
    SUPPLIER_2_WHOLESALE_RETAIL = "supplier_2_wholesale_retail"


class SupplierInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    tax_id: str | None = Field(default=None, max_length=20)
    layout_code: LayoutCode


class Supplier(SupplierInput):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
