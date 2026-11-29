from decimal import Decimal


def evaluate_status(
    price: Decimal | None, product_id: int | None, duplicated: bool = False
) -> tuple[str, list[str]]:
    issues: list[str] = []
    if price is None:
        issues.append("missing_price")
    elif price == 0:
        issues.append("zero_price")
    elif price < 0:
        issues.append("invalid_price")
    if product_id is None:
        issues.append("unlinked")
    if duplicated:
        issues.append("duplicated_in_file")
    if issues:
        return "PENDING", issues
    return "VALID", issues
