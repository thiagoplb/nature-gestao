from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import pdfplumber

from app.modules.importing.parsers.errors import PdfUnreadable


@dataclass(frozen=True)
class Word:
    text: str
    x0: float
    x1: float
    top: float
    bottom: float

    @property
    def center(self) -> float:
        return (self.x0 + self.x1) / 2


@dataclass(frozen=True)
class PageWords:
    number: int
    words: tuple[Word, ...]


@dataclass(frozen=True)
class PdfDocument:
    pages: tuple[PageWords, ...]


def _read(pdf) -> PdfDocument:
    return PdfDocument(
        pages=tuple(
            PageWords(
                number=index + 1,
                words=tuple(
                    Word(
                        text=word["text"],
                        x0=float(word["x0"]),
                        x1=float(word["x1"]),
                        top=float(word["top"]),
                        bottom=float(word["bottom"]),
                    )
                    for word in page.extract_words()
                ),
            )
            for index, page in enumerate(pdf.pages)
        )
    )


def load_bytes(data: bytes) -> PdfDocument:
    try:
        pdf = pdfplumber.open(BytesIO(data))
    except Exception as exc:
        raise PdfUnreadable("Could not open PDF.") from exc
    try:
        return _read(pdf)
    except Exception as exc:
        raise PdfUnreadable(f"Could not read PDF: {exc}") from exc
    finally:
        pdf.close()


def load_document(path: str | Path) -> PdfDocument:
    try:
        pdf = pdfplumber.open(path)
    except Exception as exc:
        raise PdfUnreadable(f"Could not open PDF: {path}") from exc
    try:
        return _read(pdf)
    except Exception as exc:
        raise PdfUnreadable(f"Could not read PDF: {exc}") from exc
    finally:
        pdf.close()
