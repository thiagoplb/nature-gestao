from decimal import Decimal

from app.modules.importing.parsers.numbers import parse_price


def test_integers_and_decimals():
    assert parse_price("32") == (Decimal(32), None)
    assert parse_price("32,5") == (Decimal("32.5"), None)
    assert parse_price("1.234,56") == (Decimal("1234.56"), None)
    assert parse_price("R$ 32,00") == (Decimal("32.00"), None)
    assert parse_price("  78  ") == (Decimal(78), None)


def test_missing_price():
    assert parse_price(None) == (None, "missing_price")
    assert parse_price("") == (None, "missing_price")
    assert parse_price("-") == (None, "missing_price")


def test_zero_price():
    assert parse_price("0") == (Decimal(0), "zero_price")
    assert parse_price("0,00") == (Decimal(0), "zero_price")


def test_invalid_price():
    assert parse_price("-5") == (None, "invalid_price")
    assert parse_price("abc") == (None, "invalid_price")
