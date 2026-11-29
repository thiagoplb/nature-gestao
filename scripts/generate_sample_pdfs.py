from pathlib import Path
import shutil

import pdfplumber
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
SAMPLES_DIR = ROOT / "samples"
FIXTURES_DIR = ROOT / "backend" / "tests" / "fixtures" / "pdfs"

PAGE_WIDTH, PAGE_HEIGHT = A4
FONT_NAME = "Helvetica"
FONT_SIZE = 11
HEADER_TOP = 60.8
FIRST_ROW_TOP = 76.1
ROW_STEP = 15.2
BASELINE_OFFSET = 7.9
BOTTOM_LIMIT = 800.0

SUPPLIER_1_COLUMNS = (
    ("Ref. Interna", 39.24),
    ("Produto", 151.22),
    ("Unidade", 388.15),
    ("Preço KG", 435.7),
    ("Preço Fardo", 485.62),
)

SUPPLIER_2_COLUMNS = (
    ("Descrição", 39.2),
    ("ATACADO", 276.2),
    ("VAREJO", 375.3),
)

UNKNOWN_COLUMNS = (
    ("Item", 39.2),
    ("Descrição", 151.2),
    ("Valor", 375.3),
)

SUPPLIER_1_V2_ROWS = (
    ("1076", "ACUCAR DE COCO", "KG", "35", "30"),
    ("1077", "DOCANTE STEVIA COLOR ANDINA 40G", "UN", "78", "78"),
    ("1078", "CHA DE HIBISCO 100G", "UN", "14", None),
    ("1079", "CAMOMILA 50G", "UN", "0", "0"),
)

SUPPLIER_1_V3_ROWS = (
    ("1076", "ACUCAR DE COCO", "KG", "35", "30"),
)

SUPPLIER_2_V2_ROWS = (
    ("ACUCAR DE COCO", "33", "34"),
    ("DOCANTE STEVIA COLOR ANDINA 40G", "78", "80"),
)

MULTILINE_ROWS = (
    ("1076", "ACUCAR DE COCO", "KG", "32", "32"),
    (None, "ORGANICO 500G", None, None, None),
    ("1077", "DOCANTE STEVIA COLOR ANDINA 40G", "UN", "78", "78"),
)

TWO_PAGES_ROWS = (
    ("1076", "ACUCAR DE COCO", "KG", "32", "32"),
    ("1077", "DOCANTE STEVIA COLOR ANDINA 40G", "UN", "78", "78"),
    ("1078", "CHA DE HIBISCO 100G", "UN", "14", "14"),
)

WRONG_LAYOUT_ROWS = (
    ("1", "ACUCAR DE COCO", "32"),
)


def _baseline(top: float) -> float:
    return PAGE_HEIGHT - top - BASELINE_OFFSET


def _draw_header(pdf: canvas.Canvas, columns) -> None:
    pdf.setFont(FONT_NAME, FONT_SIZE)
    for index, (label, x) in enumerate(columns):
        suffix = " " if index < len(columns) - 1 else ""
        pdf.drawString(x, _baseline(HEADER_TOP), label + suffix)


def _draw_row(pdf: canvas.Canvas, columns, row, top: float) -> None:
    pdf.setFont(FONT_NAME, FONT_SIZE)
    for (_, x), value in zip(columns, row):
        if value:
            pdf.drawString(x, _baseline(top), value)


def write_table_pdf(path: Path, columns, rows, page_breaks=frozenset()) -> None:
    pdf = canvas.Canvas(str(path), pagesize=A4)
    _draw_header(pdf, columns)
    top = FIRST_ROW_TOP
    for index, row in enumerate(rows):
        if top > BOTTOM_LIMIT or index in page_breaks:
            pdf.showPage()
            _draw_header(pdf, columns)
            top = FIRST_ROW_TOP
        _draw_row(pdf, columns, row, top)
        top += ROW_STEP
    pdf.save()


def write_textless_pdf(path: Path) -> None:
    pdf = canvas.Canvas(str(path), pagesize=A4)
    pdf.setFillGray(0.88)
    pdf.rect(39.2, PAGE_HEIGHT - 91.3, 517.0, 45.7, stroke=0, fill=1)
    pdf.save()


def _row_tops(page) -> list[float]:
    tops = sorted({round(word["top"], 1) for word in page.extract_words()})
    return [top for top in tops if top > HEADER_TOP + 1]


def _verify_header(page, columns) -> None:
    header_words = [word for word in page.extract_words() if abs(word["top"] - HEADER_TOP) < 3]
    header_text = " ".join(word["text"] for word in header_words)
    for label, _ in columns:
        if label not in header_text:
            raise AssertionError(f"missing header label {label!r} in {header_text!r}")
    first_x = columns[0][1]
    if abs(header_words[0]["x0"] - first_x) > 0.6:
        raise AssertionError(f"header starts at {header_words[0]['x0']}, expected {first_x}")


def verify(path: Path, expected_rows: int, expected_pages: int, columns=None, has_text: bool = True) -> None:
    with pdfplumber.open(path) as document:
        if len(document.pages) != expected_pages:
            raise AssertionError(f"{path.name}: {len(document.pages)} pages, expected {expected_pages}")
        row_count = 0
        for page in document.pages:
            if bool(page.chars) != has_text:
                raise AssertionError(f"{path.name}: text presence does not match expectation")
            if columns and page.chars:
                _verify_header(page, columns)
            row_count += len(_row_tops(page))
    if row_count != expected_rows:
        raise AssertionError(f"{path.name}: {row_count} rows, expected {expected_rows}")
    print(f"{path.relative_to(ROOT)}: {expected_pages} page(s), {expected_rows} row(s), verified")


def main() -> None:
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)

    for original in ("Fornecedor_1.pdf", "Fornecedor_2.pdf"):
        shutil.copyfile(ROOT / original, SAMPLES_DIR / original)

    write_table_pdf(SAMPLES_DIR / "Fornecedor_1_v2.pdf", SUPPLIER_1_COLUMNS, SUPPLIER_1_V2_ROWS)
    write_table_pdf(SAMPLES_DIR / "Fornecedor_1_v3.pdf", SUPPLIER_1_COLUMNS, SUPPLIER_1_V3_ROWS)
    write_table_pdf(SAMPLES_DIR / "Fornecedor_2_v2.pdf", SUPPLIER_2_COLUMNS, SUPPLIER_2_V2_ROWS)
    write_table_pdf(SAMPLES_DIR / "Fornecedor_layout_errado.pdf", UNKNOWN_COLUMNS, WRONG_LAYOUT_ROWS)

    write_table_pdf(FIXTURES_DIR / "multiline.pdf", SUPPLIER_1_COLUMNS, MULTILINE_ROWS)
    write_table_pdf(FIXTURES_DIR / "two_pages.pdf", SUPPLIER_1_COLUMNS, TWO_PAGES_ROWS, page_breaks={1})
    write_textless_pdf(FIXTURES_DIR / "textless.pdf")
    write_table_pdf(FIXTURES_DIR / "wrong_layout.pdf", UNKNOWN_COLUMNS, WRONG_LAYOUT_ROWS)

    verify(SAMPLES_DIR / "Fornecedor_1.pdf", 2, 1, SUPPLIER_1_COLUMNS)
    verify(SAMPLES_DIR / "Fornecedor_1_v2.pdf", 4, 1, SUPPLIER_1_COLUMNS)
    verify(SAMPLES_DIR / "Fornecedor_1_v3.pdf", 1, 1, SUPPLIER_1_COLUMNS)
    verify(SAMPLES_DIR / "Fornecedor_2.pdf", 2, 1, SUPPLIER_2_COLUMNS)
    verify(SAMPLES_DIR / "Fornecedor_2_v2.pdf", 2, 1, SUPPLIER_2_COLUMNS)
    verify(SAMPLES_DIR / "Fornecedor_layout_errado.pdf", 1, 1, UNKNOWN_COLUMNS)
    verify(FIXTURES_DIR / "multiline.pdf", 3, 1, SUPPLIER_1_COLUMNS)
    verify(FIXTURES_DIR / "two_pages.pdf", 3, 2, SUPPLIER_1_COLUMNS)
    verify(FIXTURES_DIR / "textless.pdf", 0, 1, has_text=False)
    verify(FIXTURES_DIR / "wrong_layout.pdf", 1, 1, UNKNOWN_COLUMNS)


if __name__ == "__main__":
    main()
