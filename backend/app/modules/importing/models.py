import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CHAR,
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.shared.database import Base


class SupplierItem(Base):
    __tablename__ = "supplier_items"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"))
    item_key: Mapped[str] = mapped_column(String(200))
    presentation: Mapped[str] = mapped_column(String(30))
    unit_key: Mapped[str] = mapped_column(String(20), server_default=text("''"))
    supplier_reference: Mapped[str | None] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(String(300))
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()"), onupdate=func.now()
    )

    __table_args__ = (
        UniqueConstraint(
            "supplier_id", "item_key", "presentation", "unit_key", name="uq_supplier_items_key"
        ),
    )


class Import(Base):
    __tablename__ = "imports"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"))
    file_name: Mapped[str] = mapped_column(String(255))
    file_hash: Mapped[str] = mapped_column(CHAR(64))
    file_size: Mapped[int] = mapped_column(Integer)
    reference_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20))
    item_count: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    valid_count: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    pending_count: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    error_code: Mapped[str | None] = mapped_column(String(50))
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint(
            "status IN ('AWAITING_REVIEW','COMPLETED','PARTIAL','FAILED')",
            name="ck_imports_status",
        ),
    )


class ImportItem(Base):
    __tablename__ = "import_items"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    import_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("imports.id"))
    line_number: Mapped[int] = mapped_column(Integer)
    page_number: Mapped[int] = mapped_column(Integer)
    supplier_reference: Mapped[str | None] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(String(300))
    normalized_description: Mapped[str] = mapped_column(String(300))
    unit: Mapped[str | None] = mapped_column(String(20))
    presentation: Mapped[str] = mapped_column(String(30))
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    raw_line: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(10))
    issues: Mapped[list] = mapped_column(JSON, default=list)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    auto_linked: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    suggested_product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    supplier_item_id: Mapped[int | None] = mapped_column(ForeignKey("supplier_items.id"))
    recorded: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    classification: Mapped[str | None] = mapped_column(String(10))
    previous_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    difference: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    variation_percent: Mapped[Decimal | None] = mapped_column(Numeric(9, 2))


class PriceHistory(Base):
    __tablename__ = "price_history"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    supplier_item_id: Mapped[int] = mapped_column(ForeignKey("supplier_items.id"))
    import_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("imports.id"))
    import_item_id: Mapped[int] = mapped_column(ForeignKey("import_items.id"), unique=True)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    reference_date: Mapped[date] = mapped_column(Date)
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    previous_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    difference: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    variation_percent: Mapped[Decimal | None] = mapped_column(Numeric(9, 2))
    classification: Mapped[str] = mapped_column(String(10))

    __table_args__ = (CheckConstraint("price > 0", name="ck_price_history_price_positive"),)


class ImportAbsence(Base):
    __tablename__ = "import_absences"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    import_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("imports.id"))
    supplier_item_id: Mapped[int] = mapped_column(ForeignKey("supplier_items.id"))
    last_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    last_reference_date: Mapped[date] = mapped_column(Date)

    __table_args__ = (UniqueConstraint("import_id", "supplier_item_id", name="uq_import_absences"),)
