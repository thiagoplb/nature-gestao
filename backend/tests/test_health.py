import httpx
import pytest

from app.main import app


@pytest.mark.asyncio
async def test_health_ok():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_layouts_codes():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/layouts")
    assert response.status_code == 200
    codes = [item["code"] for item in response.json()]
    assert codes == ["supplier_1_ref_unit_bale", "supplier_2_wholesale_retail"]
