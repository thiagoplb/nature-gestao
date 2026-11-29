import pytest
from pydantic import ValidationError

from app.modules.product.schemas import ProductInput
from app.modules.supplier.schemas import SupplierInput


def test_product_input_accepts_numeric_strings():
    data = ProductInput(
        code="ACU-001",
        name="Acucar de coco",
        unit="KG",
        purchase_price="32.00",
        sale_price="50",
        stock_current="10.5",
    )
    assert data.purchase_price is not None
    assert data.stock_current is not None
    assert data.model_dump(mode="json")["purchase_price"] == "32.00"
    assert data.model_dump(mode="json")["stock_current"] == "10.500"


def test_product_input_defaults():
    data = ProductInput(code="ACU-001", name="Acucar de coco", unit="KG")
    dumped = data.model_dump(mode="json")
    assert dumped["purchase_price"] is None
    assert dumped["stock_current"] == "0.000"
    assert dumped["status"] == "ACTIVE"


def test_supplier_input_layout_code():
    data = SupplierInput(name="Fornecedor 1", layout_code="supplier_1_ref_unit_bale")
    assert data.layout_code == "supplier_1_ref_unit_bale"
    with pytest.raises(ValidationError):
        SupplierInput(name="Fornecedor X", layout_code="unknown_layout")
