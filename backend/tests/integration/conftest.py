import os
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.main import create_app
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
    created: dict[str, list[int]] = {"products": [], "suppliers": []}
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
        if created["products"]:
            await session.execute(delete(Product).where(Product.id.in_(created["products"])))
        if created["suppliers"]:
            await session.execute(delete(Supplier).where(Supplier.id.in_(created["suppliers"])))
        await session.commit()
