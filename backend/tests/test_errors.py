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
    assert "fields" in body["error"]["details"]
