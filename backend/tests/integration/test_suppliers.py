from tests.integration.conftest import unique


def payload(name: str | None = None, **overrides):
    data = {
        "name": name or unique("Fornecedor"),
        "tax_id": None,
        "layout_code": "supplier_1_ref_unit_bale",
    }
    data.update(overrides)
    return data


async def test_create_supplier(api):
    client, created = api
    response = await client.post("/api/suppliers", json=payload())
    assert response.status_code == 201
    body = response.json()
    created["suppliers"].append(body["id"])
    assert body["layout_code"] == "supplier_1_ref_unit_bale"


async def test_duplicate_name(api):
    client, created = api
    name = unique("Fornecedor")
    response = await client.post("/api/suppliers", json=payload(name))
    assert response.status_code == 201
    created["suppliers"].append(response.json()["id"])
    response = await client.post("/api/suppliers", json=payload(name))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "duplicate_name"


async def test_create_supplier_validation_error(api):
    client, _ = api
    response = await client.post("/api/suppliers", json=payload(layout_code="unknown_layout"))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert "layout_code" in response.json()["error"]["details"]["fields"]


async def test_get_and_list_suppliers(api):
    client, created = api
    name = unique("Fornecedor")
    response = await client.post("/api/suppliers", json=payload(name))
    supplier_id = response.json()["id"]
    created["suppliers"].append(supplier_id)

    response = await client.get(f"/api/suppliers/{supplier_id}")
    assert response.status_code == 200
    assert response.json()["name"] == name

    response = await client.get("/api/suppliers/999999999")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"

    response = await client.get("/api/suppliers")
    assert response.status_code == 200
    assert any(item["id"] == supplier_id for item in response.json())
