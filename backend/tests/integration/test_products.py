from tests.integration.conftest import unique


def payload(code: str | None = None, **overrides):
    data = {
        "code": code or unique("PRD"),
        "name": "Acucar de coco",
        "category": "Mercearia",
        "unit": "KG",
        "purchase_price": "32.00",
        "sale_price": "50.00",
        "stock_current": "10.000",
        "stock_minimum": "2.000",
        "status": "ACTIVE",
    }
    data.update(overrides)
    return data


async def test_create_product(api):
    client, created = api
    response = await client.post("/api/products", json=payload())
    assert response.status_code == 201
    body = response.json()
    created["products"].append(body["id"])
    assert body["purchase_price"] == "32.00"
    assert body["stock_current"] == "10.000"
    assert body["status"] == "ACTIVE"


async def test_duplicate_code(api):
    client, created = api
    code = unique("PRD")
    response = await client.post("/api/products", json=payload(code))
    assert response.status_code == 201
    created["products"].append(response.json()["id"])
    response = await client.post("/api/products", json=payload(code, name="Outro"))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "duplicate_code"


async def test_create_product_validation_error(api):
    client, _ = api
    response = await client.post("/api/products", json=payload(code="", unit=""))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


async def test_get_update_and_search_products(api):
    client, created = api
    code = unique("PRD")
    response = await client.post("/api/products", json=payload(code, name="Acucar Mascavo"))
    created["products"].append(response.json()["id"])
    product_id = response.json()["id"]

    response = await client.get(f"/api/products/{product_id}")
    assert response.status_code == 200
    assert response.json()["code"] == code

    response = await client.get("/api/products/999999999")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"

    response = await client.put(
        f"/api/products/{product_id}", json=payload(code, name="Acucar Refinado")
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Acucar Refinado"

    response = await client.put("/api/products/999999999", json=payload())
    assert response.status_code == 404

    response = await client.get("/api/products", params={"q": code[-8:]})
    assert response.status_code == 200
    assert any(item["code"] == code for item in response.json())


async def test_update_product_duplicate_code(api):
    client, created = api
    first = await client.post("/api/products", json=payload())
    second = await client.post("/api/products", json=payload())
    created["products"].extend([first.json()["id"], second.json()["id"]])
    response = await client.put(
        f"/api/products/{second.json()['id']}",
        json=payload(first.json()["code"]),
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "duplicate_code"
