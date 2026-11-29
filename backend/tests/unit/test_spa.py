import httpx
import pytest

from app.main import create_app


@pytest.mark.asyncio
async def test_spa_serves_index_files_and_falls_back(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text("<html>spa</html>")
    (tmp_path / "app.js").write_text("console")
    monkeypatch.setenv("FRONTEND_DIST_DIR", str(tmp_path))
    app = create_app()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        assert (await client.get("/")).text == "<html>spa</html>"
        assert (await client.get("/produtos")).text == "<html>spa</html>"
        assert (await client.get("/app.js")).text == "console"
        response = await client.get("/api/unknown-route")
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"


@pytest.mark.asyncio
async def test_spa_never_escapes_dist_dir(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text("<html>spa</html>")
    secret = tmp_path.parent / "secret.txt"
    secret.write_text("secret")
    monkeypatch.setenv("FRONTEND_DIST_DIR", str(tmp_path))
    app = create_app()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/../secret.txt")
        assert response.text == "<html>spa</html>"
        assert "secret" not in response.text
