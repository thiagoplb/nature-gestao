from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal


@dataclass(frozen=True)
class Comparison:
    classification: str
    previous_price: Decimal | None
    current_price: Decimal
    difference: Decimal | None
    variation_percent: Decimal | None


def compare(previous: Decimal | None, current: Decimal) -> Comparison:
    if previous is None:
        return Comparison("NEW", None, current, None, None)
    difference = current - previous
    if difference > 0:
        classification = "INCREASED"
    elif difference < 0:
        classification = "DECREASED"
    else:
        classification = "UNCHANGED"
    variation_percent = None
    if previous > 0:
        variation_percent = ((difference / previous) * 100).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    return Comparison(classification, previous, current, difference, variation_percent)
