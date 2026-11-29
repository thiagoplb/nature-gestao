from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.product import repository, service
from app.modules.product.schemas import Product, ProductInput
from app.shared.database import get_session
from app.shared.errors import error_body

router = APIRouter(prefix="/api/products", tags=["products"])

Session = Annotated[AsyncSession, Depends(get_session)]


@router.get("", response_model=list[Product])
async def list_products(session: Session, q: str | None = None):
    return await repository.list_products(session, q)


@router.post("", status_code=201, response_model=Product)
async def create_product(data: ProductInput, session: Session):
    try:
        product = await service.create_product(session, data)
    except service.DuplicateProductCode as exc:
        return JSONResponse(
            status_code=409,
            content=error_body(
                "duplicate_code", "Código de produto já cadastrado.", {"code": exc.code}
            ),
        )
    await session.commit()
    await session.refresh(product)
    return product


@router.get("/{product_id}", response_model=Product)
async def get_product(product_id: int, session: Session):
    product = await repository.get_by_id(session, product_id)
    if product is None:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Produto não encontrado.")
        )
    return product


@router.put("/{product_id}", response_model=Product)
async def update_product(product_id: int, data: ProductInput, session: Session):
    try:
        product = await service.update_product(session, product_id, data)
    except service.ProductNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Produto não encontrado.")
        )
    except service.DuplicateProductCode as exc:
        return JSONResponse(
            status_code=409,
            content=error_body(
                "duplicate_code", "Código de produto já cadastrado.", {"code": exc.code}
            ),
        )
    await session.commit()
    await session.refresh(product)
    return product
