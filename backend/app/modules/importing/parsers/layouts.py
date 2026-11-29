from dataclasses import dataclass


@dataclass(frozen=True)
class ColumnSpec:
    header_label: str
    field: str
    presentation: str | None = None


@dataclass(frozen=True)
class LayoutSpec:
    layout_code: str
    columns: tuple[ColumnSpec, ...]


SUPPLIER_1 = LayoutSpec(
    layout_code="supplier_1_ref_unit_bale",
    columns=(
        ColumnSpec("Ref. Interna", "supplier_reference"),
        ColumnSpec("Produto", "description"),
        ColumnSpec("Unidade", "unit"),
        ColumnSpec("Preço KG", "price", "UNIDADE"),
        ColumnSpec("Preço Fardo", "price", "FARDO"),
    ),
)

SUPPLIER_2 = LayoutSpec(
    layout_code="supplier_2_wholesale_retail",
    columns=(
        ColumnSpec("Descrição", "description"),
        ColumnSpec("ATACADO", "price", "ATACADO"),
        ColumnSpec("VAREJO", "price", "VAREJO"),
    ),
)

LAYOUT_SPECS = (SUPPLIER_1, SUPPLIER_2)
