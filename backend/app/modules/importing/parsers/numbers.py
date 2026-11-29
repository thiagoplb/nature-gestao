import re
from decimal import Decimal, InvalidOperation

_NUMERIC = re.compile(r"^-?\d+(\.\d+)?$")


def parse_price(raw: str | None) -> tuple[Decimal | None, str | None]:
    if raw is None or raw.strip() in ("", "-"):
        return None, "missing_price"
    cleaned = raw.strip().removeprefix("R$").replace(" ", "")
    if "," in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".")
    if not _NUMERIC.match(cleaned):
        return None, "invalid_price"
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        return None, "invalid_price"
    if value < 0:
        return None, "invalid_price"
    if value == 0:
        return value, "zero_price"
    return value, None
