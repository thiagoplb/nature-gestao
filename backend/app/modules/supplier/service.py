from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.supplier import repository
from app.modules.supplier.models import Supplier
from app.modules.supplier.schemas import SupplierInput


class SupplierNotFound(Exception):
    def __init__(self, supplier_id: int):
        self.supplier_id = supplier_id


class DuplicateSupplierName(Exception):
    def __init__(self, name: str):
        self.name = name


async def get_supplier(session: AsyncSession, supplier_id: int) -> Supplier | None:
    return await repository.get_by_id(session, supplier_id)


async def create_supplier(session: AsyncSession, data: SupplierInput) -> Supplier:
    if await repository.get_by_name(session, data.name):
        raise DuplicateSupplierName(data.name)
    supplier = repository.build_supplier(data)
    session.add(supplier)
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        raise DuplicateSupplierName(data.name)
    return supplier
