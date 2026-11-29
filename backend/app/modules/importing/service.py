import hashlib
import logging
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.importing import models
from app.modules.importing.parsers import get_parser
from app.modules.importing.parsers.document import load_bytes
from app.modules.importing.parsers.errors import LayoutMismatch, PdfUnreadable, PdfWithoutText
from app.modules.importing.parsers.normalize import normalize_text
from app.modules.importing.parsers.protocol import ExtractedItem
from app.modules.importing.schemas import (
    AbsentItem,
    Comparison,
    ImportDetail,
    ImportItem,
    ImportSummary,
    PriceHistoryEntry,
)
from app.modules.pricing.comparison import compare
from app.modules.pricing.status import evaluate_status
from app.modules.product import service as product_service
from app.modules.supplier import service as supplier_service

logger = logging.getLogger("nature.importing")

ACTIVE_STATUSES = ("AWAITING_REVIEW", "COMPLETED", "PARTIAL")


class ImportNotFound(Exception):
    pass


class ImportItemNotFound(Exception):
    pass


class ProductMissing(Exception):
    pass


class InvalidStatus(Exception):
    pass


class ItemNotValid(Exception):
    pass


class SupersededError(Exception):
    pass


class InvalidReferenceDate(Exception):
    pass


class DuplicateFile(Exception):
    def __init__(self, attempt_id: UUID, existing_id: UUID):
        self.attempt_id = attempt_id
        self.existing_id = existing_id


class ReferenceDateBeforeLast(Exception):
    def __init__(self, attempt_id: UUID):
        self.attempt_id = attempt_id


class DocumentFailed(Exception):
    def __init__(self, code: str, message: str, attempt_id: UUID | None = None):
        self.code = code
        self.message = message
        self.attempt_id = attempt_id


def _log(
    event: str,
    import_id: UUID | None = None,
    supplier_id: int | None = None,
    file_name: str | None = None,
    reason: str | None = None,
    item_count: int | None = None,
    pending_count: int | None = None,
) -> None:
    logger.info(
        event,
        extra={
            "event": event,
            "import_id": import_id,
            "supplier_id": supplier_id,
            "file_name": file_name,
            "reason": reason,
            "item_count": item_count,
            "pending_count": pending_count,
        },
    )


def _item_key(
    supplier_id: int, reference: str | None, normalized: str, presentation: str, unit: str | None
) -> tuple:
    return (supplier_id, reference or normalized, presentation, unit or "")


async def _load_links(session: AsyncSession, supplier_id: int) -> dict:
    result = await session.execute(
        select(models.SupplierItem).where(models.SupplierItem.supplier_id == supplier_id)
    )
    rows = result.scalars().all()
    return {(row.supplier_id, row.item_key, row.presentation, row.unit_key): row for row in rows}


def _suggest(extracted: ExtractedItem, products) -> int | None:
    if extracted.supplier_reference:
        for product in products:
            if product.code == extracted.supplier_reference:
                return product.id
    matches = [p for p in products if normalize_text(p.name) == extracted.normalized_description]
    if len(matches) == 1:
        return matches[0].id
    return None


def _merge_issues(
    parser_issues, price: Decimal | None, product_id: int | None
) -> tuple[str, list[str]]:
    duplicated = "duplicated_in_file" in parser_issues
    status, extra = evaluate_status(price, product_id, duplicated)
    merged = list(dict.fromkeys([*parser_issues, *extra]))
    return status, merged


def _recount(import_row: models.Import, items: list[models.ImportItem]) -> None:
    import_row.item_count = len(items)
    import_row.valid_count = sum(1 for item in items if item.status == "VALID")
    import_row.pending_count = sum(1 for item in items if item.status == "PENDING")


async def _record_failed(
    session: AsyncSession,
    supplier_id: int,
    file_name: str,
    file_hash: str,
    file_size: int,
    reference_date: date,
    code: str,
    message: str,
) -> models.Import:
    row = models.Import(
        supplier_id=supplier_id,
        file_name=file_name,
        file_hash=file_hash,
        file_size=file_size,
        reference_date=reference_date,
        status="FAILED",
        error_code=code,
        error_message=message,
    )
    session.add(row)
    await session.flush()
    _log("import.started", import_id=row.id, supplier_id=supplier_id, file_name=file_name)
    _log(
        "import.failed",
        import_id=row.id,
        supplier_id=supplier_id,
        file_name=file_name,
        reason=code,
    )
    return row


async def upload_import(
    session: AsyncSession,
    supplier_id: int,
    filename: str | None,
    content: bytes,
    reference_date: date | None,
    max_upload_mb: int,
) -> UUID:
    supplier = await supplier_service.get_supplier(session, supplier_id)
    if supplier is None:
        _log("import.failed", supplier_id=supplier_id, file_name=filename, reason="not_found")
        raise supplier_service.SupplierNotFound(supplier_id)
    file_name = filename or ""
    if not file_name.lower().endswith(".pdf"):
        _log(
            "import.failed",
            supplier_id=supplier_id,
            file_name=file_name,
            reason="unsupported_file_type",
        )
        raise DocumentFailed("unsupported_file_type", "Tipo de arquivo não suportado.")
    file_size = len(content)
    if file_size > max_upload_mb * 1024 * 1024:
        _log("import.failed", supplier_id=supplier_id, file_name=file_name, reason="file_too_large")
        raise DocumentFailed("file_too_large", "Arquivo excede o tamanho máximo.")
    file_hash = hashlib.sha256(content).hexdigest()
    resolved_date = reference_date or date.today()
    existing = (
        (
            await session.execute(
                select(models.Import)
                .where(
                    models.Import.supplier_id == supplier_id,
                    models.Import.file_hash == file_hash,
                    models.Import.status.in_(ACTIVE_STATUSES),
                )
                .order_by(models.Import.created_at.desc())
            )
        )
        .scalars()
        .first()
    )
    if existing is not None:
        attempt = await _record_failed(
            session,
            supplier_id,
            file_name,
            file_hash,
            file_size,
            resolved_date,
            "duplicate_file",
            "Arquivo já importado.",
        )
        raise DuplicateFile(attempt.id, existing.id)
    latest = (
        await session.execute(
            select(func.max(models.Import.reference_date)).where(
                models.Import.supplier_id == supplier_id,
                models.Import.status.in_(("COMPLETED", "PARTIAL")),
            )
        )
    ).scalar()
    if latest is not None and resolved_date < latest:
        attempt = await _record_failed(
            session,
            supplier_id,
            file_name,
            file_hash,
            file_size,
            resolved_date,
            "reference_date_before_last_import",
            "Data anterior à última importação.",
        )
        raise ReferenceDateBeforeLast(attempt.id)
    try:
        document = load_bytes(content)
        result = get_parser(supplier.layout_code).parse(document)
    except PdfWithoutText:
        attempt = await _record_failed(
            session,
            supplier_id,
            file_name,
            file_hash,
            file_size,
            resolved_date,
            "pdf_without_text",
            "PDF sem texto extraível.",
        )
        raise DocumentFailed("pdf_without_text", "PDF sem texto extraível.", attempt.id)
    except PdfUnreadable:
        attempt = await _record_failed(
            session,
            supplier_id,
            file_name,
            file_hash,
            file_size,
            resolved_date,
            "pdf_unreadable",
            "Não foi possível ler o PDF.",
        )
        raise DocumentFailed("pdf_unreadable", "Não foi possível ler o PDF.", attempt.id)
    except LayoutMismatch:
        attempt = await _record_failed(
            session,
            supplier_id,
            file_name,
            file_hash,
            file_size,
            resolved_date,
            "layout_mismatch",
            "Layout não reconhecido para o fornecedor.",
        )
        raise DocumentFailed(
            "layout_mismatch", "Layout não reconhecido para o fornecedor.", attempt.id
        )
    import_row = models.Import(
        supplier_id=supplier_id,
        file_name=file_name,
        file_hash=file_hash,
        file_size=file_size,
        reference_date=resolved_date,
        status="AWAITING_REVIEW",
    )
    session.add(import_row)
    await session.flush()
    _log(
        "import.started",
        import_id=import_row.id,
        supplier_id=supplier_id,
        file_name=file_name,
    )
    products = await product_service.list_active_products(session)
    links = await _load_links(session, supplier_id)
    items: list[models.ImportItem] = []
    for extracted in result.items:
        key = _item_key(
            supplier_id,
            extracted.supplier_reference,
            extracted.normalized_description,
            extracted.presentation,
            extracted.unit,
        )
        link = links.get(key)
        product_id = link.product_id if link is not None else None
        auto_linked = product_id is not None
        suggested = None if auto_linked else _suggest(extracted, products)
        status, issues = _merge_issues(extracted.issues, extracted.price, product_id)
        items.append(
            models.ImportItem(
                import_id=import_row.id,
                line_number=extracted.line_number,
                page_number=extracted.page_number,
                supplier_reference=extracted.supplier_reference,
                description=extracted.description,
                normalized_description=extracted.normalized_description,
                unit=extracted.unit,
                presentation=extracted.presentation,
                quantity=extracted.quantity,
                price=extracted.price,
                raw_line=extracted.raw_line,
                status=status,
                issues=list(issues),
                product_id=product_id,
                auto_linked=auto_linked,
                suggested_product_id=suggested,
            )
        )
    session.add_all(items)
    await session.flush()
    _recount(import_row, items)
    await session.flush()
    _log(
        "import.extracted",
        import_id=import_row.id,
        supplier_id=supplier_id,
        file_name=file_name,
        item_count=import_row.item_count,
        pending_count=import_row.pending_count,
    )
    return import_row.id


async def list_imports(session: AsyncSession, supplier_id: int | None) -> list[ImportSummary]:
    from app.modules.supplier.models import Supplier

    statement = (
        select(models.Import, Supplier.name)
        .join(Supplier, Supplier.id == models.Import.supplier_id)
        .order_by(models.Import.created_at.desc(), models.Import.id.desc())
    )
    if supplier_id is not None:
        statement = statement.where(models.Import.supplier_id == supplier_id)
    rows = (await session.execute(statement)).all()
    return [
        ImportSummary(
            id=row[0].id,
            supplier_id=row[0].supplier_id,
            supplier_name=row[1],
            file_name=row[0].file_name,
            file_hash=row[0].file_hash,
            reference_date=row[0].reference_date,
            status=row[0].status,
            item_count=row[0].item_count,
            valid_count=row[0].valid_count,
            pending_count=row[0].pending_count,
            error_code=row[0].error_code,
            error_message=row[0].error_message,
            created_at=row[0].created_at,
            confirmed_at=row[0].confirmed_at,
        )
        for row in rows
    ]


async def _item_names(session: AsyncSession, items: list[models.ImportItem]) -> dict[int, str]:
    ids = {i.product_id for i in items if i.product_id} | {
        i.suggested_product_id for i in items if i.suggested_product_id
    }
    if not ids:
        return {}
    from app.modules.product.models import Product

    rows = (
        await session.execute(select(Product.id, Product.name).where(Product.id.in_(ids)))
    ).all()
    return {row[0]: row[1] for row in rows}


def _to_item_schema(item: models.ImportItem, names: dict[int, str]) -> ImportItem:
    comparison = None
    if item.classification == "PENDING":
        comparison = Comparison(
            classification="PENDING",
            previous_price=None,
            current_price=None,
            difference=None,
            variation_percent=None,
        )
    elif item.classification is not None:
        comparison = Comparison(
            classification=item.classification,
            previous_price=item.previous_price,
            current_price=item.price,
            difference=item.difference,
            variation_percent=item.variation_percent,
        )
    return ImportItem(
        id=item.id,
        line_number=item.line_number,
        page_number=item.page_number,
        supplier_reference=item.supplier_reference,
        description=item.description,
        unit=item.unit,
        presentation=item.presentation,
        quantity=item.quantity,
        price=item.price,
        status=item.status,
        issues=list(item.issues or []),
        product_id=item.product_id,
        product_name=names.get(item.product_id) if item.product_id else None,
        auto_linked=item.auto_linked,
        suggested_product_id=item.suggested_product_id,
        suggested_product_name=names.get(item.suggested_product_id)
        if item.suggested_product_id
        else None,
        recorded=item.recorded,
        comparison=comparison,
    )


async def build_detail(session: AsyncSession, import_id: UUID) -> ImportDetail:
    import_row = await session.get(models.Import, import_id)
    if import_row is None:
        raise ImportNotFound()
    from app.modules.supplier.models import Supplier

    supplier = await session.get(Supplier, import_row.supplier_id)
    items = (
        (
            await session.execute(
                select(models.ImportItem)
                .where(models.ImportItem.import_id == import_id)
                .order_by(models.ImportItem.line_number, models.ImportItem.id)
            )
        )
        .scalars()
        .all()
    )
    names = await _item_names(session, list(items))
    absences = (
        await session.execute(
            select(models.ImportAbsence, models.SupplierItem)
            .join(
                models.SupplierItem,
                models.SupplierItem.id == models.ImportAbsence.supplier_item_id,
            )
            .where(models.ImportAbsence.import_id == import_id)
            .order_by(models.ImportAbsence.id)
        )
    ).all()
    absence_product_ids = {link.product_id for _, link in absences if link.product_id}
    absence_names: dict[int, str] = {}
    if absence_product_ids:
        from app.modules.product.models import Product

        rows = (
            await session.execute(
                select(Product.id, Product.name).where(Product.id.in_(absence_product_ids))
            )
        ).all()
        absence_names = {row[0]: row[1] for row in rows}
    return ImportDetail(
        id=import_row.id,
        supplier_id=import_row.supplier_id,
        supplier_name=supplier.name if supplier else "",
        file_name=import_row.file_name,
        file_hash=import_row.file_hash,
        reference_date=import_row.reference_date,
        status=import_row.status,
        item_count=import_row.item_count,
        valid_count=import_row.valid_count,
        pending_count=import_row.pending_count,
        error_code=import_row.error_code,
        error_message=import_row.error_message,
        created_at=import_row.created_at,
        confirmed_at=import_row.confirmed_at,
        items=[_to_item_schema(item, names) for item in items],
        absent_items=[
            AbsentItem(
                supplier_item_id=link.id,
                supplier_reference=link.supplier_reference,
                description=link.description,
                presentation=link.presentation,
                unit=link.unit_key or None,
                product_id=link.product_id,
                product_name=absence_names.get(link.product_id) if link.product_id else None,
                last_price=absence.last_price,
                last_reference_date=absence.last_reference_date,
            )
            for absence, link in absences
        ],
    )


async def patch_item(
    session: AsyncSession,
    import_id: UUID,
    item_id: int,
    price_provided: bool,
    price: Decimal | None,
    product_provided: bool,
    product_id: int | None,
) -> ImportItem:
    import_row = await session.get(models.Import, import_id)
    if import_row is None:
        raise ImportNotFound()
    item = await session.get(models.ImportItem, item_id)
    if item is None or item.import_id != import_row.id:
        raise ImportItemNotFound()
    editable = import_row.status == "AWAITING_REVIEW" or (
        import_row.status == "PARTIAL" and item.status == "PENDING" and not item.recorded
    )
    if not editable:
        raise InvalidStatus()
    if product_provided:
        if product_id is None:
            item.product_id = None
            item.auto_linked = False
        else:
            product = await product_service.get_product(session, product_id)
            if product is None:
                raise ProductMissing()
            item.product_id = product_id
            item.auto_linked = False
    if price_provided:
        item.price = price
    duplicated = "duplicated_in_file" in (item.issues or [])
    status, extra = evaluate_status(item.price, item.product_id, duplicated)
    base = ["duplicated_in_file"] if duplicated else []
    item.status = status
    item.issues = list(dict.fromkeys([*base, *extra]))
    if item.product_id is None:
        products = await product_service.list_active_products(session)
        item.suggested_product_id = _suggest_like(item, products)
    else:
        item.suggested_product_id = None
    await session.flush()
    items = (
        (
            await session.execute(
                select(models.ImportItem).where(models.ImportItem.import_id == import_row.id)
            )
        )
        .scalars()
        .all()
    )
    _recount(import_row, list(items))
    await session.flush()
    names = await _item_names(session, [item])
    return _to_item_schema(item, names)


def _suggest_like(item: models.ImportItem, products) -> int | None:
    if item.supplier_reference:
        for product in products:
            if product.code == item.supplier_reference:
                return product.id
    matches = [p for p in products if normalize_text(p.name) == (item.normalized_description or "")]
    if len(matches) == 1:
        return matches[0].id
    return None


async def _latest_history(
    session: AsyncSession,
    supplier_item_id: int,
    at_most: date | None = None,
) -> models.PriceHistory | None:
    statement = (
        select(models.PriceHistory)
        .where(models.PriceHistory.supplier_item_id == supplier_item_id)
        .order_by(
            models.PriceHistory.reference_date.desc(),
            models.PriceHistory.recorded_at.desc(),
            models.PriceHistory.id.desc(),
        )
    )
    if at_most is not None:
        statement = statement.where(models.PriceHistory.reference_date <= at_most)
    return (await session.execute(statement)).scalars().first()


async def _upsert_link(
    session: AsyncSession,
    links: dict,
    supplier_id: int,
    item: models.ImportItem,
) -> models.SupplierItem:
    key = _item_key(
        supplier_id,
        item.supplier_reference,
        item.normalized_description,
        item.presentation,
        item.unit,
    )
    link = links.get(key)
    if link is None:
        link = models.SupplierItem(
            supplier_id=supplier_id,
            item_key=key[1],
            presentation=item.presentation,
            unit_key=item.unit or "",
            supplier_reference=item.supplier_reference,
            description=item.description,
            product_id=item.product_id,
        )
        session.add(link)
        await session.flush()
        links[key] = link
    else:
        link.product_id = item.product_id
        link.supplier_reference = item.supplier_reference
        link.description = item.description
        await session.flush()
    item.supplier_item_id = link.id
    return link


async def confirm_import(session: AsyncSession, import_id: UUID) -> ImportDetail:
    import_row = await session.get(models.Import, import_id)
    if import_row is None:
        raise ImportNotFound()
    if import_row.status != "AWAITING_REVIEW":
        raise InvalidStatus()
    items = (
        (
            await session.execute(
                select(models.ImportItem)
                .where(models.ImportItem.import_id == import_id)
                .order_by(models.ImportItem.line_number, models.ImportItem.id)
            )
        )
        .scalars()
        .all()
    )
    items = list(items)
    links = await _load_links(session, import_row.supplier_id)
    for item in items:
        if item.product_id is None:
            item.classification = "PENDING"
            continue
        link = await _upsert_link(session, links, import_row.supplier_id, item)
        previous = await _latest_history(session, link.id)
        result = compare(previous.price if previous else None, item.price)
        session.add(
            models.PriceHistory(
                supplier_item_id=link.id,
                import_id=import_row.id,
                import_item_id=item.id,
                price=item.price,
                reference_date=import_row.reference_date,
                previous_price=result.previous_price,
                difference=result.difference,
                variation_percent=result.variation_percent,
                classification=result.classification,
            )
        )
        item.recorded = True
        item.classification = result.classification
        item.previous_price = result.previous_price
        item.difference = result.difference
        item.variation_percent = result.variation_percent
    await session.flush()
    present_ids = {item.supplier_item_id for item in items if item.supplier_item_id}
    history_ids = (
        (
            await session.execute(
                select(models.PriceHistory.supplier_item_id)
                .join(
                    models.SupplierItem,
                    models.SupplierItem.id == models.PriceHistory.supplier_item_id,
                )
                .where(models.SupplierItem.supplier_id == import_row.supplier_id)
                .distinct()
            )
        )
        .scalars()
        .all()
    )
    for supplier_item_id in history_ids:
        if supplier_item_id in present_ids:
            continue
        latest = await _latest_history(session, supplier_item_id)
        session.add(
            models.ImportAbsence(
                import_id=import_row.id,
                supplier_item_id=supplier_item_id,
                last_price=latest.price,
                last_reference_date=latest.reference_date,
            )
        )
    await session.flush()
    _recount(import_row, items)
    import_row.status = "COMPLETED" if import_row.pending_count == 0 else "PARTIAL"
    import_row.confirmed_at = datetime.now(UTC)
    await session.flush()
    _log(
        "import.confirmed",
        import_id=import_row.id,
        supplier_id=import_row.supplier_id,
        file_name=import_row.file_name,
        item_count=import_row.item_count,
        pending_count=import_row.pending_count,
    )
    return await build_detail(session, import_row.id)


async def resolve_item(session: AsyncSession, import_id: UUID, item_id: int) -> ImportDetail:
    import_row = await session.get(models.Import, import_id)
    if import_row is None:
        raise ImportNotFound()
    if import_row.status != "PARTIAL":
        raise InvalidStatus()
    item = await session.get(models.ImportItem, item_id)
    if item is None or item.import_id != import_row.id:
        raise ImportItemNotFound()
    if item.recorded or item.status != "VALID" or item.product_id is None:
        raise ItemNotValid()
    links = await _load_links(session, import_row.supplier_id)
    link = await _upsert_link(session, links, import_row.supplier_id, item)
    later = (
        await session.execute(
            select(models.PriceHistory.id)
            .where(
                models.PriceHistory.supplier_item_id == link.id,
                models.PriceHistory.reference_date > import_row.reference_date,
            )
            .limit(1)
        )
    ).first()
    if later is not None:
        raise SupersededError()
    previous = await _latest_history(session, link.id, at_most=import_row.reference_date)
    result = compare(previous.price if previous else None, item.price)
    session.add(
        models.PriceHistory(
            supplier_item_id=link.id,
            import_id=import_row.id,
            import_item_id=item.id,
            price=item.price,
            reference_date=import_row.reference_date,
            previous_price=result.previous_price,
            difference=result.difference,
            variation_percent=result.variation_percent,
            classification=result.classification,
        )
    )
    item.recorded = True
    item.classification = result.classification
    item.previous_price = result.previous_price
    item.difference = result.difference
    item.variation_percent = result.variation_percent
    await session.flush()
    items = (
        (
            await session.execute(
                select(models.ImportItem).where(models.ImportItem.import_id == import_row.id)
            )
        )
        .scalars()
        .all()
    )
    _recount(import_row, list(items))
    if import_row.pending_count == 0:
        import_row.status = "COMPLETED"
    await session.flush()
    _log(
        "import.item_resolved",
        import_id=import_row.id,
        supplier_id=import_row.supplier_id,
        file_name=import_row.file_name,
        item_count=import_row.item_count,
        pending_count=import_row.pending_count,
    )
    return await build_detail(session, import_row.id)


async def history_entries(
    session: AsyncSession,
    product_id: int | None,
    supplier_id: int | None,
    import_id: UUID | None,
) -> list[PriceHistoryEntry]:
    from app.modules.product.models import Product
    from app.modules.supplier.models import Supplier

    statement = (
        select(
            models.PriceHistory,
            models.SupplierItem,
            Product.name,
            Supplier.id,
            Supplier.name,
        )
        .join(
            models.SupplierItem,
            models.SupplierItem.id == models.PriceHistory.supplier_item_id,
        )
        .join(Product, Product.id == models.SupplierItem.product_id)
        .join(Supplier, Supplier.id == models.SupplierItem.supplier_id)
        .order_by(
            models.PriceHistory.reference_date.desc(),
            models.PriceHistory.recorded_at.desc(),
            models.PriceHistory.id.desc(),
        )
    )
    if product_id is not None:
        statement = statement.where(models.SupplierItem.product_id == product_id)
    if supplier_id is not None:
        statement = statement.where(models.SupplierItem.supplier_id == supplier_id)
    if import_id is not None:
        statement = statement.where(models.PriceHistory.import_id == import_id)
    rows = (await session.execute(statement)).all()
    return [
        PriceHistoryEntry(
            id=entry.id,
            import_id=entry.import_id,
            reference_date=entry.reference_date,
            recorded_at=entry.recorded_at,
            supplier_id=supplier_row_id,
            supplier_name=supplier_name,
            supplier_reference=link.supplier_reference,
            description=link.description,
            presentation=link.presentation,
            unit=link.unit_key or None,
            product_id=link.product_id,
            product_name=product_name,
            price=entry.price,
            previous_price=entry.previous_price,
            difference=entry.difference,
            variation_percent=entry.variation_percent,
            classification=entry.classification,
        )
        for entry, link, product_name, supplier_row_id, supplier_name in rows
    ]
