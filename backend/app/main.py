from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from app.shared.config import get_settings
from app.shared.errors import register_exception_handlers
from app.shared.layouts import LAYOUTS
from app.shared.logging import setup_logging


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)
    app = FastAPI(title="Nature Gestão")
    register_exception_handlers(app)

    @app.get("/api/health")
    async def health():
        return {"status": "ok"}

    @app.get("/api/layouts")
    async def list_layouts():
        return LAYOUTS

    dist = Path(__file__).resolve().parents[3] / "frontend" / "dist"
    index = dist / "index.html"
    if dist.is_dir() and index.is_file():

        @app.get("/{full_path:path}")
        async def spa_fallback(full_path: str):
            candidate = dist / full_path
            if full_path and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(index)

    return app


app = create_app()
