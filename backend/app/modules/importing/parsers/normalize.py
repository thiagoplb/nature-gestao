import re
import unicodedata


def normalize_text(value: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", ascii_text).strip().upper()


def normalize_label(value: str) -> str:
    return re.sub(r"[^A-Z0-9 ]", "", normalize_text(value))
