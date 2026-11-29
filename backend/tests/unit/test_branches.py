import pytest
from pydantic import BaseModel, ValidationError

from app.modules.importing.parsers import get_parser, load_document
from app.modules.importing.parsers.document import PdfDocument, Word
from app.modules.importing.parsers.engine import ColumnTableParser
from app.modules.importing.parsers.errors import PdfUnreadable
from app.shared.types import Price, Quantity


class Priced(BaseModel):
    price: Price | None = None
    quantity: Quantity | None = None


def test_numeric_inputs_are_accepted():
    data = Priced(price=32, quantity=10.5)
    assert data.price is not None
    assert data.model_dump(mode="json")["quantity"] == "10.500"


def test_invalid_and_non_finite_rejected():
    for value in ("abc", "R$ -", float("nan")):
        with pytest.raises(ValidationError):
            Priced(price=value)
    with pytest.raises(ValidationError):
        Priced(price=True)


def test_get_parser_unknown_code():
    with pytest.raises(ValueError):
        get_parser("nope")


def test_missing_file_is_unreadable():
    with pytest.raises(PdfUnreadable):
        load_document("tests/fixtures/pdfs/does-not-exist.pdf")


def test_footer_line_becomes_document_issue():
    parser = get_parser("supplier_1_ref_unit_bale")
    document = load_document("../samples/Fornecedor_1.pdf")
    page = document.pages[0]
    footer = Word(text="110", x0=435.70, x1=460.0, top=200.0, bottom=210.0)
    patched = PdfDocument(pages=(type(page)(number=page.number, words=(*page.words, footer)),))
    result = parser.parse(patched)
    assert len(result.items) == 4
    assert len(result.document_issues) == 1


def test_parse_quantity_invalid_returns_none():
    assert ColumnTableParser._parse_quantity("abc") is None
    assert ColumnTableParser._parse_quantity("") is None


def test_engine_singleton():
    from app.shared.config import Settings
    from app.shared.database import get_engine

    first = get_engine(Settings())
    assert get_engine() is first
