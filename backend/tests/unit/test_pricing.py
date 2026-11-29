from decimal import Decimal

from app.modules.pricing.comparison import compare
from app.modules.pricing.status import evaluate_status


def test_increase():
    result = compare(Decimal(32), Decimal(35))
    assert result.classification == "INCREASED"
    assert result.difference == Decimal(3)
    assert result.variation_percent == Decimal("9.38")


def test_decrease():
    result = compare(Decimal(32), Decimal(30))
    assert result.classification == "DECREASED"
    assert result.difference == Decimal(-2)
    assert result.variation_percent == Decimal("-6.25")


def test_unchanged():
    result = compare(Decimal(78), Decimal(78))
    assert result.classification == "UNCHANGED"
    assert result.difference == Decimal(0)
    assert result.variation_percent == Decimal("0.00")


def test_new_item():
    result = compare(None, Decimal(14))
    assert result.classification == "NEW"
    assert result.previous_price is None
    assert result.difference is None
    assert result.variation_percent is None


def test_zero_price_is_pending():
    status, issues = evaluate_status(Decimal(0), 1)
    assert status == "PENDING"
    assert "zero_price" in issues


def test_unlinked_is_pending():
    status, issues = evaluate_status(Decimal(32), None)
    assert status == "PENDING"
    assert "unlinked" in issues


def test_percent_is_none_when_previous_is_zero():
    result = compare(Decimal(0), Decimal(20))
    assert result.classification == "INCREASED"
    assert result.difference == Decimal(20)
    assert result.variation_percent is None


def test_valid_item():
    status, issues = evaluate_status(Decimal(32), 7)
    assert status == "VALID"
    assert issues == []


def test_missing_and_invalid_prices_are_pending():
    for price in (None, Decimal(-5)):
        status, _issues = evaluate_status(price, 7)
        assert status == "PENDING"
    assert "missing_price" in evaluate_status(None, 7)[1]
    assert "invalid_price" in evaluate_status(Decimal(-5), 7)[1]


def test_duplicated_is_pending():
    status, issues = evaluate_status(Decimal(32), 7, duplicated=True)
    assert status == "PENDING"
    assert "duplicated_in_file" in issues
