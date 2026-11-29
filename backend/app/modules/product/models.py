from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Numeric, String, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.shared.database import Base


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str | None] = mapped_column(String(100))
    unit: Mapped[str] = mapped_column(String(20))
    purchase_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    sale_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    stock_current: Mapped[Decimal] = mapped_column(Numeric(12, 3), server_default=text("0"))
    stock_minimum: Mapped[Decimal] = mapped_column(Numeric(12, 3), server_default=text("0"))
    status: Mapped[str] = mapped_column(String(10), server_default=text("'ACTIVE'"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()"), onupdate=func.now()
    )
