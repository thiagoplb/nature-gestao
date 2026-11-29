import re
from dataclasses import dataclass, field, replace
from decimal import Decimal, InvalidOperation

from app.modules.importing.parsers.document import PdfDocument, Word
from app.modules.importing.parsers.errors import LayoutMismatch, PdfWithoutText
from app.modules.importing.parsers.layouts import LayoutSpec
from app.modules.importing.parsers.normalize import normalize_label, normalize_text
from app.modules.importing.parsers.numbers import parse_price
from app.modules.importing.parsers.protocol import ExtractedItem, ParseResult

ROW_TOLERANCE = 3.0
UNIT_PATTERN = re.compile(r"(\d+)\s*(G|KG|ML|L)\b")


@dataclass
class _Draft:
    line_number: int
    page_number: int
    supplier_reference: str | None
    description: str
    unit: str | None
    presentation: str
    quantity: Decimal | None
    price: Decimal | None
    raw_line: str
    issues: list[str] = field(default_factory=list)


def group_rows(words: tuple[Word, ...]) -> list[list[Word]]:
    rows: list[list[Word]] = []
    for word in sorted(words, key=lambda item: (item.top, item.x0)):
        if rows and word.top - rows[-1][0].top <= ROW_TOLERANCE:
            rows[-1].append(word)
        else:
            rows.append([word])
    return rows


def extract_unit(description: str) -> str | None:
    match = UNIT_PATTERN.search(normalize_text(description))
    if match is None:
        return None
    return f"{match.group(1)}{match.group(2)}"


def to_extracted(draft: _Draft) -> ExtractedItem:
    return ExtractedItem(
        line_number=draft.line_number,
        page_number=draft.page_number,
        supplier_reference=draft.supplier_reference,
        description=draft.description,
        normalized_description=normalize_text(draft.description),
        unit=draft.unit,
        presentation=draft.presentation,
        quantity=draft.quantity,
        price=draft.price,
        raw_line=draft.raw_line,
        issues=tuple(draft.issues),
    )


def with_duplicate_flags(items: list[ExtractedItem]) -> list[ExtractedItem]:
    counts: dict[tuple[str, str, str], int] = {}
    for item in items:
        key = (
            item.supplier_reference or item.normalized_description,
            item.presentation,
            item.unit or "",
        )
        counts[key] = counts.get(key, 0) + 1
    result = []
    for item in items:
        key = (
            item.supplier_reference or item.normalized_description,
            item.presentation,
            item.unit or "",
        )
        if counts[key] > 1 and "duplicated_in_file" not in item.issues:
            result.append(replace(item, issues=item.issues + ("duplicated_in_file",)))
        else:
            result.append(item)
    return result


class ColumnTableParser:
    def __init__(self, spec: LayoutSpec):
        self._spec = spec

    @property
    def layout_code(self) -> str:
        return self._spec.layout_code

    def _header_anchors(self, row: list[Word]) -> list[float] | None:
        norms = [normalize_label(word.text) for word in row]
        labels = [normalize_label(column.header_label).split() for column in self._spec.columns]
        anchors: list[float] = []
        cursor = 0
        for label in labels:
            found = False
            while cursor + len(label) <= len(norms):
                if norms[cursor : cursor + len(label)] == label:
                    anchors.append(row[cursor].x0)
                    cursor += len(label)
                    found = True
                    break
                cursor += 1
            if not found:
                return None
        return anchors

    def _assign(self, row: list[Word], anchors: list[float]) -> list[str]:
        bounds = [0.0, *anchors[1:], float("inf")]
        cells = ["" for _ in anchors]
        for word in sorted(row, key=lambda item: item.x0):
            for index in range(len(anchors)):
                if bounds[index] <= word.x0 < bounds[index + 1]:
                    cells[index] += word.text + " "
                    break
        return [cell.strip() for cell in cells]

    def matches(self, document: PdfDocument) -> bool:
        return any(
            self._header_anchors(row) is not None
            for page in document.pages
            for row in group_rows(page.words)
        )

    def parse(self, document: PdfDocument) -> ParseResult:
        if all(len(page.words) == 0 for page in document.pages):
            raise PdfWithoutText("PDF has no extractable text.")
        anchors: list[float] | None = None
        for page in document.pages:
            for row in group_rows(page.words):
                found = self._header_anchors(row)
                if found is not None:
                    anchors = found
                    break
            if anchors is not None:
                break
        if anchors is None:
            raise LayoutMismatch("Header does not match the supplier layout.")
        drafts: list[_Draft] = []
        document_issues: list[str] = []
        line_number = 0
        row_start = 0
        gaps: list[float] = []
        for page in document.pages:
            previous_top: float | None = None
            for row in group_rows(page.words):
                if self._header_anchors(row) is not None:
                    continue
                texts = self._assign(row, anchors)
                by_field = {c.header_label: t for c, t in zip(self._spec.columns, texts)}
                reference = self._cell("supplier_reference", by_field) or None
                description = self._cell("description", by_field)
                unit_cell = self._cell("unit", by_field) or None
                quantity_text = self._cell("quantity", by_field)
                price_cells = [
                    (column.presentation or "", by_field[column.header_label])
                    for column in self._spec.columns
                    if column.field == "price"
                ]
                top = row[0].top
                if not reference and description and not any(text for _, text in price_cells):
                    average = sum(gaps) / len(gaps) if gaps else 15.2
                    if drafts and previous_top is not None and top - previous_top <= 1.5 * average:
                        for draft in drafts[row_start:]:
                            draft.description += " " + description
                        continue
                    document_issues.append(f"page {page.number}: ignored line {self._raw(row)!r}")
                    continue
                if not reference and not description:
                    if any(text for _, text in price_cells) or unit_cell or quantity_text:
                        document_issues.append(
                            f"page {page.number}: ignored line {self._raw(row)!r}"
                        )
                    continue
                line_number += 1
                if previous_top is not None:
                    gaps.append(top - previous_top)
                previous_top = top
                row_start = len(drafts)
                unit = unit_cell or extract_unit(description)
                quantity = self._parse_quantity(quantity_text)
                raw_line = self._raw(row)
                for presentation, price_text in price_cells:
                    price, issue = parse_price(price_text if price_text else None)
                    draft = _Draft(
                        line_number=line_number,
                        page_number=page.number,
                        supplier_reference=reference,
                        description=description,
                        unit=unit,
                        presentation=presentation,
                        quantity=quantity,
                        price=price,
                        raw_line=raw_line,
                    )
                    if issue is not None:
                        draft.issues.append(issue)
                    drafts.append(draft)
        items = with_duplicate_flags([to_extracted(draft) for draft in drafts])
        return ParseResult(items=tuple(items), document_issues=tuple(document_issues))

    def _cell(self, spec_field: str, by_label: dict[str, str]) -> str:
        for column in self._spec.columns:
            if column.field == spec_field:
                return by_label[column.header_label]
        return ""

    @staticmethod
    def _raw(row: list[Word]) -> str:
        return " ".join(word.text for word in sorted(row, key=lambda item: item.x0))

    @staticmethod
    def _parse_quantity(text: str) -> Decimal | None:
        if not text:
            return None
        try:
            return Decimal(text.replace(",", "."))
        except InvalidOperation:
            return None
