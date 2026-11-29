from datetime import datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.shared.types import Price, Quantity


class ProductStatus(str, Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class ProductInput(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=200)
    category: str | None = Field(default=None, max_length=100)
    unit: str = Field(min_length=1, max_length=20)
    purchase_price: Price | None = None
    sale_price: Price | None = None
    stock_current: Quantity = Field(default=Decimal(0))
    stock_minimum: Quantity = Field(default=Decimal(0))
    status: ProductStatus = ProductStatus.ACTIVE


class Product(ProductInput):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
