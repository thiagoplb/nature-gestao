from dataclasses import dataclass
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


def load_document(path: str | Path) -> PdfDocument:
    try:
        pdf = pdfplumber.open(path)
    except Exception as exc:
        raise PdfUnreadable(f"Could not open PDF: {path}") from exc
    try:
        pages = tuple(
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
    except Exception as exc:
        raise PdfUnreadable(f"Could not read PDF: {path}") from exc
    finally:
        pdf.close()
    return PdfDocument(pages=pages)
