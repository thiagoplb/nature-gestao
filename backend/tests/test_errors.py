import httpx
import pytest
from fastapi import FastAPI
from pydantic import BaseModel

from app.main import app
from app.shared.errors import register_exception_handlers


class Item(BaseModel):
    name: str


def make_app() -> FastAPI:
    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.post("/items")
    async def create_item(item: Item):
        return item

    return test_app


@pytest.mark.asyncio
async def test_unknown_route_returns_not_found_envelope():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/no-such-route")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


@pytest.mark.asyncio
async def test_validation_error_envelope():
    test_app = make_app()
    transport = httpx.ASGITransport(app=test_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/items", json={})
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "validation_error"
    assert body["error"]["details"]["fields"] == {"name": "Campo obrigatório."}


@pytest.mark.asyncio
async def test_field_messages_are_portuguese():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/api/products", json={"code": "", "name": "Acucar", "unit": "KG"}
        )
    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert fields["code"] == "Deve ter ao menos 1 caractere."

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/api/suppliers", json={"name": "F", "layout_code": "nope"})
    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert fields["layout_code"] == "Valor inválido."

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/api/products",
            json={"code": "C1", "name": "Acucar", "unit": "KG", "purchase_price": "abc"},
        )
    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert fields["purchase_price"] == "Deve ser um número válido."
