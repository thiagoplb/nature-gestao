from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.product.models import Product
from app.modules.product.schemas import ProductInput


async def get_by_id(session: AsyncSession, product_id: int) -> Product | None:
    return await session.get(Product, product_id)


async def get_by_code(session: AsyncSession, code: str) -> Product | None:
    result = await session.execute(select(Product).where(Product.code == code))
    return result.scalar_one_or_none()


async def list_products(session: AsyncSession, query: str | None) -> list[Product]:
    statement = select(Product).order_by(Product.id)
    if query:
        like = f"%{query}%"
        statement = statement.where(or_(Product.code.ilike(like), Product.name.ilike(like)))
    result = await session.execute(statement)
    return list(result.scalars().all())


async def list_active(session: AsyncSession) -> list[Product]:
    result = await session.execute(
        select(Product).where(Product.status == "ACTIVE").order_by(Product.id)
    )
    return list(result.scalars().all())


def build_product(data: ProductInput) -> Product:
    return Product(**data.model_dump())
