from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.supplier.models import Supplier
from app.modules.supplier.schemas import SupplierInput


async def get_by_id(session: AsyncSession, supplier_id: int) -> Supplier | None:
    return await session.get(Supplier, supplier_id)


async def get_by_name(session: AsyncSession, name: str) -> Supplier | None:
    result = await session.execute(select(Supplier).where(Supplier.name == name))
    return result.scalar_one_or_none()


async def list_suppliers(session: AsyncSession) -> list[Supplier]:
    result = await session.execute(select(Supplier).order_by(Supplier.id))
    return list(result.scalars().all())


def build_supplier(data: SupplierInput) -> Supplier:
    return Supplier(**data.model_dump())
