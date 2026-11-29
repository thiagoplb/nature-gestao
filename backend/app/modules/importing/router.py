from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.importing import service
from app.modules.importing.schemas import (
    ImportDetail,
    ImportItem,
    ImportItemPatch,
    ImportSummary,
    PriceHistoryEntry,
)
from app.modules.supplier import service as supplier_service
from app.shared.config import get_settings
from app.shared.database import get_session
from app.shared.errors import error_body

router = APIRouter(prefix="/api", tags=["importing"])

Session = Annotated[AsyncSession, Depends(get_session)]


def _duplicate_payload(exc: service.DuplicateFile):
    return error_body(
        "duplicate_file",
        "Arquivo já importado.",
        {"import_id": str(exc.attempt_id), "existing_import_id": str(exc.existing_id)},
    )


@router.post("/imports", status_code=201, response_model=ImportDetail)
async def upload_import(
    session: Session,
    supplier_id: Annotated[int, Form()],
    file: Annotated[UploadFile, File()],
    reference_date: Annotated[str | None, Form()] = None,
):
    settings = get_settings()
    try:
        resolved = date.fromisoformat(reference_date) if reference_date else None
    except ValueError:
        return JSONResponse(
            status_code=422,
            content=error_body(
                "validation_error",
                "Dados inválidos.",
                {"fields": {"reference_date": "Deve estar no formato AAAA-MM-DD."}},
            ),
        )
    content = await file.read()
    try:
        import_id = await service.upload_import(
            session,
            supplier_id,
            file.filename,
            content,
            resolved,
            settings.max_upload_mb,
        )
    except supplier_service.SupplierNotFound:
        await session.rollback()
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Fornecedor não encontrado.")
        )
    except service.DuplicateFile as exc:
        await session.commit()
        return JSONResponse(status_code=409, content=_duplicate_payload(exc))
    except service.ReferenceDateBeforeLast as exc:
        await session.commit()
        return JSONResponse(
            status_code=422,
            content=error_body(
                "reference_date_before_last_import",
                "Data anterior à última importação.",
                {"import_id": str(exc.attempt_id)},
            ),
        )
    except service.DocumentFailed as exc:
        if exc.attempt_id is not None:
            await session.commit()
        else:
            await session.rollback()
        status = (
            413
            if exc.code == "file_too_large"
            else 415
            if exc.code == "unsupported_file_type"
            else 422
        )
        details = {} if exc.attempt_id is None else {"import_id": str(exc.attempt_id)}
        return JSONResponse(status_code=status, content=error_body(exc.code, exc.message, details))
    await session.commit()
    return await service.build_detail(session, import_id)


@router.get("/imports", response_model=list[ImportSummary])
async def list_imports(session: Session, supplier_id: int | None = None):
    return await service.list_imports(session, supplier_id)


@router.get("/imports/{import_id}", response_model=ImportDetail)
async def get_import(import_id: UUID, session: Session):
    try:
        return await service.build_detail(session, import_id)
    except service.ImportNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Importação não encontrada.")
        )


@router.patch("/imports/{import_id}/items/{item_id}", response_model=ImportItem)
async def patch_import_item(import_id: UUID, item_id: int, data: ImportItemPatch, session: Session):
    try:
        item = await service.patch_item(
            session,
            import_id,
            item_id,
            "price" in data.model_fields_set,
            data.price,
            "product_id" in data.model_fields_set,
            data.product_id,
        )
    except service.ImportNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Importação não encontrada.")
        )
    except service.ImportItemNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Item não encontrado.")
        )
    except service.ProductMissing:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Produto não encontrado.")
        )
    except service.InvalidStatus:
        await session.rollback()
        return JSONResponse(
            status_code=409,
            content=error_body("invalid_status", "Operação não permitida neste status."),
        )
    await session.commit()
    return item


@router.post("/imports/{import_id}/confirm", response_model=ImportDetail)
async def confirm_import(import_id: UUID, session: Session):
    try:
        detail = await service.confirm_import(session, import_id)
    except service.ImportNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Importação não encontrada.")
        )
    except service.InvalidStatus:
        await session.rollback()
        return JSONResponse(
            status_code=409,
            content=error_body("invalid_status", "Operação não permitida neste status."),
        )
    await session.commit()
    return detail


@router.post("/imports/{import_id}/items/{item_id}/resolve", response_model=ImportDetail)
async def resolve_item(import_id: UUID, item_id: int, session: Session):
    try:
        detail = await service.resolve_item(session, import_id, item_id)
    except service.ImportNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Importação não encontrada.")
        )
    except service.ImportItemNotFound:
        return JSONResponse(
            status_code=404, content=error_body("not_found", "Item não encontrado.")
        )
    except service.InvalidStatus:
        await session.rollback()
        return JSONResponse(
            status_code=409,
            content=error_body("invalid_status", "Operação não permitida neste status."),
        )
    except service.ItemNotValid:
        await session.rollback()
        return JSONResponse(
            status_code=409,
            content=error_body("item_not_valid", "Item ainda não está válido."),
        )
    except service.SupersededError:
        await session.rollback()
        return JSONResponse(
            status_code=409,
            content=error_body(
                "superseded_by_later_import", "Já existe histórico posterior para este item."
            ),
        )
    await session.commit()
    return detail


@router.get("/price-history", response_model=list[PriceHistoryEntry])
async def list_price_history(
    session: Session,
    product_id: int | None = None,
    supplier_id: int | None = None,
    import_id: UUID | None = None,
):
    return await service.history_entries(session, product_id, supplier_id, import_id)
