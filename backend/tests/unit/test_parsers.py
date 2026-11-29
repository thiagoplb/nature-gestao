from decimal import Decimal

import pytest

from app.modules.importing.parsers import get_parser, load_document, parse_pdf, with_duplicate_flags
from app.modules.importing.parsers.errors import LayoutMismatch, PdfWithoutText
from app.modules.importing.parsers.protocol import ExtractedItem

SAMPLES = "../samples"
FIXTURES = "tests/fixtures/pdfs"


def test_supplier_1_original_has_four_items():
    result = parse_pdf(f"{SAMPLES}/Fornecedor_1.pdf", "supplier_1_ref_unit_bale")
    assert len(result.items) == 4
    first = result.items[0]
    assert first.supplier_reference == "1076"
    assert first.presentation == "UNIDADE"
    assert first.unit == "KG"
    assert first.price == Decimal(32)
    assert first.issues == ()
    assert result.items[1].presentation == "FARDO"


def test_supplier_1_v2_cases():
    result = parse_pdf(f"{SAMPLES}/Fornecedor_1_v2.pdf", "supplier_1_ref_unit_bale")
    assert len(result.items) == 8
    by_key = {(item.supplier_reference, item.presentation): item for item in result.items}
    assert by_key[("1076", "UNIDADE")].price == Decimal(35)
    assert by_key[("1076", "FARDO")].price == Decimal(30)
    assert by_key[("1078", "FARDO")].price is None
    assert by_key[("1078", "FARDO")].issues == ("missing_price",)
    for key in (("1079", "UNIDADE"), ("1079", "FARDO")):
        assert by_key[key].price == Decimal(0)
        assert by_key[key].issues == ("zero_price",)


def test_supplier_1_v3_has_two_items():
    result = parse_pdf(f"{SAMPLES}/Fornecedor_1_v3.pdf", "supplier_1_ref_unit_bale")
    assert len(result.items) == 2
    assert result.items[0].price == Decimal(35)


def test_supplier_2_original_presentations_and_units():
    result = parse_pdf(f"{SAMPLES}/Fornecedor_2.pdf", "supplier_2_wholesale_retail")
    assert len(result.items) == 4
    first = result.items[0]
    assert first.supplier_reference is None
    assert first.presentation == "ATACADO"
    assert first.unit is None
    assert first.price == Decimal(32)
    docante = next(item for item in result.items if "DOCANTE" in item.description)
    assert docante.unit == "40G"


def test_supplier_2_v2_prices():
    result = parse_pdf(f"{SAMPLES}/Fornecedor_2_v2.pdf", "supplier_2_wholesale_retail")
    prices = [(item.presentation, item.price) for item in result.items]
    assert prices == [
        ("ATACADO", Decimal(33)),
        ("VAREJO", Decimal(34)),
        ("ATACADO", Decimal(78)),
        ("VAREJO", Decimal(80)),
    ]


def test_multiline_description_is_concatenated():
    result = parse_pdf(f"{FIXTURES}/multiline.pdf", "supplier_1_ref_unit_bale")
    assert len(result.items) == 4
    first = result.items[0]
    assert "ORGANICO" in first.description
    assert first.normalized_description == "ACUCAR DE COCO ORGANICO 500G"


def test_two_pages_continue_numbering():
    result = parse_pdf(f"{FIXTURES}/two_pages.pdf", "supplier_1_ref_unit_bale")
    assert len(result.items) == 6
    assert result.items[0].page_number == 1
    assert result.items[-1].page_number == 2
    assert result.document_issues == ()


def test_textless_pdf_fails():
    with pytest.raises(PdfWithoutText):
        parse_pdf(f"{FIXTURES}/textless.pdf", "supplier_1_ref_unit_bale")


def test_wrong_layout_fails_and_does_not_match():
    document = load_document(f"{FIXTURES}/wrong_layout.pdf")
    parser = get_parser("supplier_1_ref_unit_bale")
    assert not parser.matches(document)
    with pytest.raises(LayoutMismatch):
        parser.parse(document)


def test_layout_errado_sample_fails_both_layouts():
    for code in ("supplier_1_ref_unit_bale", "supplier_2_wholesale_retail"):
        with pytest.raises(LayoutMismatch):
            parse_pdf(f"{SAMPLES}/Fornecedor_layout_errado.pdf", code)


def test_matches_true_for_correct_layout():
    document = load_document(f"{SAMPLES}/Fornecedor_1.pdf")
    assert get_parser("supplier_1_ref_unit_bale").matches(document)
    assert not get_parser("supplier_2_wholesale_retail").matches(document)


def test_duplicated_keys_are_flagged():
    base = ExtractedItem(
        line_number=1,
        page_number=1,
        supplier_reference="1076",
        description="ACUCAR DE COCO",
        normalized_description="ACUCAR DE COCO",
        unit="KG",
        presentation="UNIDADE",
        quantity=None,
        price=Decimal(32),
        raw_line="1076 ACUCAR DE COCO KG 32",
        issues=(),
    )
    first, second = with_duplicate_flags([base, base])
    assert first.issues == ("duplicated_in_file",)
    assert second.issues == ("duplicated_in_file",)
    (single,) = with_duplicate_flags([base])
    assert single.issues == ()
