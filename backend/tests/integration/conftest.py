import asyncio
import os
import uuid
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.main import create_app
from app.modules.importing.models import (
    Import,
    ImportAbsence,
    ImportItem,
    PriceHistory,
    SupplierItem,
)
from app.modules.product.models import Product
from app.modules.supplier.models import Supplier
from app.shared.database import get_session


def database_url() -> str:
    user = os.getenv("POSTGRES_USER", "nature")
    password = os.getenv("POSTGRES_PASSWORD", "change-me")
    host = os.getenv("POSTGRES_HOST", "localhost")
    port = os.getenv("POSTGRES_PORT", "5432")
    db = os.getenv("POSTGRES_DB", "nature")
    return f"postgresql+asyncpg://{user}:{password}@{host}:{port}/{db}"


@pytest.fixture
async def engine():
    engine = create_async_engine(database_url(), poolclass=NullPool)
    yield engine
    await engine.dispose()


def unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


@pytest.fixture
async def api(engine):
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    created: dict[str, list] = {"products": [], "suppliers": [], "imports": []}
    async with factory() as session:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
        app = create_app()

        async def override():
            yield session

        app.dependency_overrides[get_session] = override
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            yield client, created
        await cleanup_tracker(session, created)
        await session.commit()


async def cleanup_tracker(session, created: dict[str, list]) -> None:
    if created["imports"]:
        item_ids = (
            (
                await session.execute(
                    select(ImportItem.id).where(ImportItem.import_id.in_(created["imports"]))
                )
            )
            .scalars()
            .all()
        )
        if item_ids:
            await session.execute(
                delete(PriceHistory).where(PriceHistory.import_item_id.in_(item_ids))
            )
        await session.execute(
            delete(ImportAbsence).where(ImportAbsence.import_id.in_(created["imports"]))
        )
        await session.execute(
            delete(ImportItem).where(ImportItem.import_id.in_(created["imports"]))
        )
        await session.execute(delete(Import).where(Import.id.in_(created["imports"])))
    if created["suppliers"]:
        await session.execute(
            delete(SupplierItem).where(SupplierItem.supplier_id.in_(created["suppliers"]))
        )
        await session.execute(delete(Supplier).where(Supplier.id.in_(created["suppliers"])))
    if created["products"]:
        await session.execute(delete(Product).where(Product.id.in_(created["products"])))


def product_payload(code: str | None = None, **overrides):
    data = {
        "code": code or unique("PRD"),
        "name": "Acucar de coco",
        "category": "Mercearia",
        "unit": "KG",
        "purchase_price": "32.00",
        "sale_price": "50.00",
        "stock_current": "10.000",
        "stock_minimum": "2.000",
        "status": "ACTIVE",
    }
    data.update(overrides)
    return data


def supplier_payload(name: str | None = None, **overrides):
    data = {
        "name": name or unique("Fornecedor"),
        "tax_id": None,
        "layout_code": "supplier_1_ref_unit_bale",
    }
    data.update(overrides)
    return data


async def seed_supplier(client, created, **overrides):
    response = await client.post("/api/suppliers", json=supplier_payload(**overrides))
    assert response.status_code == 201, response.text
    created["suppliers"].append(response.json()["id"])
    return response.json()


async def seed_product(client, created, **overrides):
    response = await client.post("/api/products", json=product_payload(**overrides))
    assert response.status_code == 201, response.text
    created["products"].append(response.json()["id"])
    return response.json()


async def upload_pdf(client, created, supplier_id, path, reference_date=None):
    content = await asyncio.to_thread(Path(path).read_bytes)
    data = {"supplier_id": str(supplier_id)}
    if reference_date is not None:
        data["reference_date"] = reference_date
    response = await client.post(
        "/api/imports",
        data=data,
        files={"file": (path.split("/")[-1], content, "application/pdf")},
    )
    if response.status_code == 201:
        created["imports"].append(response.json()["id"])
    return response
