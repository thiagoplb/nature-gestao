from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Annotated

from pydantic import BeforeValidator, PlainSerializer


def _parse_decimal(value: object, places: int) -> Decimal | None:
    if value is None:
        return None
    try:
        if isinstance(value, Decimal):
            parsed = value
        elif isinstance(value, (int, float)):
            parsed = Decimal(str(value))
        else:
            text = str(value).strip()
            if not text:
                raise ValueError("empty decimal")
            parsed = Decimal(text)
    except InvalidOperation:
        raise ValueError("invalid decimal")
    if not parsed.is_finite():
        raise ValueError("invalid decimal")
    return parsed.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)


def _parse_price(value: object) -> Decimal | None:
    return _parse_decimal(value, 2)


def _parse_quantity(value: object) -> Decimal | None:
    return _parse_decimal(value, 3)


Price = Annotated[
    Decimal,
    BeforeValidator(_parse_price),
    PlainSerializer(lambda value: format(value, ".2f"), return_type=str),
]

Quantity = Annotated[
    Decimal,
    BeforeValidator(_parse_quantity),
    PlainSerializer(lambda value: format(value, ".3f"), return_type=str),
]
