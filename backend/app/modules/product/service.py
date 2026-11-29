from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.product import repository
from app.modules.product.models import Product
from app.modules.product.schemas import ProductInput


class ProductNotFound(Exception):
    def __init__(self, product_id: int):
        self.product_id = product_id


class DuplicateProductCode(Exception):
    def __init__(self, code: str):
        self.code = code


async def get_product(session: AsyncSession, product_id: int) -> Product | None:
    return await repository.get_by_id(session, product_id)


async def list_active_products(session: AsyncSession) -> list[Product]:
    return await repository.list_active(session)


async def create_product(session: AsyncSession, data: ProductInput) -> Product:
    if await repository.get_by_code(session, data.code):
        raise DuplicateProductCode(data.code)
    product = repository.build_product(data)
    session.add(product)
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        raise DuplicateProductCode(data.code)
    return product


async def update_product(session: AsyncSession, product_id: int, data: ProductInput) -> Product:
    product = await repository.get_by_id(session, product_id)
    if product is None:
        raise ProductNotFound(product_id)
    existing = await repository.get_by_code(session, data.code)
    if existing is not None and existing.id != product_id:
        raise DuplicateProductCode(data.code)
    for name, value in data.model_dump().items():
        setattr(product, name, value)
    product.updated_at = datetime.now(UTC)
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        raise DuplicateProductCode(data.code)
    return product
