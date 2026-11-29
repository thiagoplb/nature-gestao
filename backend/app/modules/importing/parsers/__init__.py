from pathlib import Path

from app.modules.importing.parsers.document import PdfDocument, load_document
from app.modules.importing.parsers.engine import ColumnTableParser, with_duplicate_flags
from app.modules.importing.parsers.errors import LayoutMismatch, PdfUnreadable, PdfWithoutText
from app.modules.importing.parsers.layouts import LAYOUT_SPECS
from app.modules.importing.parsers.protocol import ExtractedItem, ParseResult, PriceListParser

PARSERS: dict[str, PriceListParser] = {
    spec.layout_code: ColumnTableParser(spec) for spec in LAYOUT_SPECS
}


def get_parser(layout_code: str) -> PriceListParser:
    try:
        return PARSERS[layout_code]
    except KeyError:
        raise ValueError(f"Unknown layout code: {layout_code}") from None


def parse_pdf(path: str | Path, layout_code: str) -> ParseResult:
    return get_parser(layout_code).parse(load_document(path))


__all__ = [
    "LAYOUT_SPECS",
    "PARSERS",
    "ExtractedItem",
    "LayoutMismatch",
    "ParseResult",
    "PdfDocument",
    "PdfUnreadable",
    "PdfWithoutText",
    "PriceListParser",
    "get_parser",
    "load_document",
    "parse_pdf",
    "with_duplicate_flags",
]
