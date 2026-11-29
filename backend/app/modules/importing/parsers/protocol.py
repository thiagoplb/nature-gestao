from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from app.modules.importing.parsers.document import PdfDocument


@dataclass(frozen=True)
class ExtractedItem:
    line_number: int
    page_number: int
    supplier_reference: str | None
    description: str
    normalized_description: str
    unit: str | None
    presentation: str
    quantity: Decimal | None
    price: Decimal | None
    raw_line: str
    issues: tuple[str, ...]


@dataclass(frozen=True)
class ParseResult:
    items: tuple[ExtractedItem, ...]
    document_issues: tuple[str, ...]


class PriceListParser(Protocol):
    layout_code: str

    def matches(self, document: PdfDocument) -> bool: ...

    def parse(self, document: PdfDocument) -> ParseResult: ...
