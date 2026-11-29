"""Initial schema with existence guards."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from alembic.migration import MigrationContext
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import CHAR, JSONB
from sqlalchemy.engine import Connection

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = (
    "products",
    "suppliers",
    "supplier_items",
    "imports",
    "import_items",
    "price_history",
    "import_absences",
)


def _connection() -> Connection:
    return op.get_bind()


def _inspector():
    return inspect(_connection())


def table_exists(name: str) -> bool:
    return _inspector().has_table(name)


def column_exists(table: str, column: str) -> bool:
    return any(c["name"] == column for c in _inspector().get_columns(table))


def index_exists(table: str, name: str) -> bool:
    return any(i["name"] == name for i in _inspector().get_indexes(table))


def ensure_column(table: str, column: sa.Column) -> None:
    if not column_exists(table, column.name):
        op.add_column(table, column)


def ensure_index(name: str, table: str, *columns: str, unique: bool = False, where=None) -> None:
    if not index_exists(table, name):
        op.create_index(name, table, list(columns), unique=unique, postgresql_where=where)


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")

    if not table_exists("products"):
        op.create_table(
            "products",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("code", sa.String(50), nullable=False, unique=True),
            sa.Column("name", sa.String(200), nullable=False),
            sa.Column("category", sa.String(100)),
            sa.Column("unit", sa.String(20), nullable=False),
            sa.Column("purchase_price", sa.Numeric(12, 2)),
            sa.Column("sale_price", sa.Numeric(12, 2)),
            sa.Column("stock_current", sa.Numeric(12, 3), nullable=False, server_default="0"),
            sa.Column("stock_minimum", sa.Numeric(12, 3), nullable=False, server_default="0"),
            sa.Column("status", sa.String(10), nullable=False, server_default=sa.text("'ACTIVE'")),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.CheckConstraint("status IN ('ACTIVE','INACTIVE')", name="ck_products_status"),
        )

    if not table_exists("suppliers"):
        op.create_table(
            "suppliers",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("name", sa.String(200), nullable=False, unique=True),
            sa.Column("tax_id", sa.String(20)),
            sa.Column("layout_code", sa.String(50), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
        )

    if not table_exists("supplier_items"):
        op.create_table(
            "supplier_items",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("supplier_id", sa.Integer(), sa.ForeignKey("suppliers.id"), nullable=False),
            sa.Column("item_key", sa.String(200), nullable=False),
            sa.Column("presentation", sa.String(30), nullable=False),
            sa.Column("unit_key", sa.String(20), nullable=False, server_default=sa.text("''")),
            sa.Column("supplier_reference", sa.String(50)),
            sa.Column("description", sa.String(300), nullable=False),
            sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id")),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.UniqueConstraint(
                "supplier_id", "item_key", "presentation", "unit_key", name="uq_supplier_items_key"
            ),
        )

    if not table_exists("imports"):
        op.create_table(
            "imports",
            sa.Column(
                "id", sa.Uuid(), primary_key=True, server_default=sa.text("gen_random_uuid()")
            ),
            sa.Column("supplier_id", sa.Integer(), sa.ForeignKey("suppliers.id"), nullable=False),
            sa.Column("file_name", sa.String(255), nullable=False),
            sa.Column("file_hash", CHAR(64), nullable=False),
            sa.Column("file_size", sa.Integer(), nullable=False),
            sa.Column("reference_date", sa.Date(), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("item_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("valid_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("pending_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("error_code", sa.String(50)),
            sa.Column("error_message", sa.Text()),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column("confirmed_at", sa.DateTime(timezone=True)),
            sa.CheckConstraint(
                "status IN ('AWAITING_REVIEW','COMPLETED','PARTIAL','FAILED')",
                name="ck_imports_status",
            ),
        )
    ensure_index(
        "uq_imports_active_hash",
        "imports",
        "supplier_id",
        "file_hash",
        unique=True,
        where=sa.text("status IN ('AWAITING_REVIEW','COMPLETED','PARTIAL')"),
    )

    if not table_exists("import_items"):
        op.create_table(
            "import_items",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("import_id", sa.Uuid(), sa.ForeignKey("imports.id"), nullable=False),
            sa.Column("line_number", sa.Integer(), nullable=False),
            sa.Column("page_number", sa.Integer(), nullable=False),
            sa.Column("supplier_reference", sa.String(50)),
            sa.Column("description", sa.String(300), nullable=False),
            sa.Column("normalized_description", sa.String(300), nullable=False),
            sa.Column("unit", sa.String(20)),
            sa.Column("presentation", sa.String(30), nullable=False),
            sa.Column("quantity", sa.Numeric(12, 3)),
            sa.Column("price", sa.Numeric(12, 2)),
            sa.Column("raw_line", sa.Text()),
            sa.Column("status", sa.String(10), nullable=False),
            sa.Column("issues", JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
            sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id")),
            sa.Column("auto_linked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("suggested_product_id", sa.Integer(), sa.ForeignKey("products.id")),
            sa.Column("supplier_item_id", sa.Integer(), sa.ForeignKey("supplier_items.id")),
            sa.Column("recorded", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("classification", sa.String(10)),
            sa.Column("previous_price", sa.Numeric(12, 2)),
            sa.Column("difference", sa.Numeric(12, 2)),
            sa.Column("variation_percent", sa.Numeric(9, 2)),
        )

    if not table_exists("price_history"):
        op.create_table(
            "price_history",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "supplier_item_id", sa.Integer(), sa.ForeignKey("supplier_items.id"), nullable=False
            ),
            sa.Column("import_id", sa.Uuid(), sa.ForeignKey("imports.id"), nullable=False),
            sa.Column(
                "import_item_id",
                sa.Integer(),
                sa.ForeignKey("import_items.id"),
                nullable=False,
                unique=True,
            ),
            sa.Column("price", sa.Numeric(12, 2), nullable=False),
            sa.Column("reference_date", sa.Date(), nullable=False),
            sa.Column(
                "recorded_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column("previous_price", sa.Numeric(12, 2)),
            sa.Column("difference", sa.Numeric(12, 2)),
            sa.Column("variation_percent", sa.Numeric(9, 2)),
            sa.Column("classification", sa.String(10), nullable=False),
            sa.CheckConstraint("price > 0", name="ck_price_history_price_positive"),
        )
    ensure_index(
        "ix_price_history_item_date",
        "price_history",
        "supplier_item_id",
        "reference_date",
        "recorded_at",
    )

    if not table_exists("import_absences"):
        op.create_table(
            "import_absences",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("import_id", sa.Uuid(), sa.ForeignKey("imports.id"), nullable=False),
            sa.Column(
                "supplier_item_id", sa.Integer(), sa.ForeignKey("supplier_items.id"), nullable=False
            ),
            sa.Column("last_price", sa.Numeric(12, 2), nullable=False),
            sa.Column("last_reference_date", sa.Date(), nullable=False),
            sa.UniqueConstraint("import_id", "supplier_item_id", name="uq_import_absences"),
        )


def downgrade() -> None:
    context = MigrationContext.configure(_connection())
    existing = set(context.dialect.get_table_names(context.bind, info_cache={}))
    for table in (
        "import_absences",
        "price_history",
        "import_items",
        "imports",
        "supplier_items",
        "suppliers",
        "products",
    ):
        if table in existing and table_exists(table):
            op.drop_table(table)
