from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.supplier import repository, service
from app.modules.supplier.schemas import Supplier, SupplierInput
from app.shared.database import get_session
from app.shared.errors import error_body

router = APIRouter(prefix="/api/suppliers", tags=["suppliers"])

Session = Annotated[AsyncSession, Depends(get_session)]


@router.get("", response_model=list[Supplier])
async def list_suppliers(session: Session):
    return await repository.list_suppliers(session)


@router.post("", status_code=201, response_model=Supplier)
async def create_supplier(data: SupplierInput, session: Session):
    try:
        supplier = await service.create_supplier(session, data)
    except service.DuplicateSupplierName as exc:
        return JSONResponse(
            status_code=409,
            content=error_body(
                "duplicate_name", "Fornecedor com este nome já cadastrado.", {"name": exc.name}
            ),
        )
    await session.commit()
    await session.refresh(supplier)
    return supplier


@router.get("/{supplier_id}", response_model=Supplier)
async def get_supplier(supplier_id: int, session: Session):
    supplier = await repository.get_by_id(session, supplier_id)
    if supplier is None:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Fornecedor não encontrado.")
        )
    return supplier
