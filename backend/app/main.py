from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.modules.importing.router import router as importing_router
from app.modules.product.router import router as product_router
from app.modules.supplier.router import router as supplier_router
from app.shared.config import Settings, get_settings
from app.shared.errors import register_exception_handlers
from app.shared.layouts import LAYOUTS
from app.shared.logging import setup_logging


def _resolve_dist(settings: Settings) -> Path | None:
    candidates = []
    if settings.frontend_dist_dir:
        candidates.append(Path(settings.frontend_dist_dir))
    candidates.append(Path(__file__).resolve().parents[2] / "frontend" / "dist")
    for candidate in candidates:
        if candidate.is_dir() and (candidate / "index.html").is_file():
            return candidate
    return None


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)
    app = FastAPI(title="Nature Gestão")
    register_exception_handlers(app)
    app.include_router(product_router)
    app.include_router(supplier_router)
    app.include_router(importing_router)

    @app.get("/api/health")
    async def health():
        return {"status": "ok"}

    @app.get("/api/layouts")
    async def list_layouts():
        return LAYOUTS

    dist = _resolve_dist(settings)
    if dist is not None:
        index = dist / "index.html"
        assets = dist / "assets"
        if assets.is_dir():
            app.mount("/assets", StaticFiles(directory=assets), name="assets")

        @app.get("/", include_in_schema=False)
        async def spa_root():
            return FileResponse(index)

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa_fallback(full_path: str):
            if full_path == "api" or full_path.startswith("api/"):
                raise StarletteHTTPException(status_code=404)
            candidate = (dist / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(dist.resolve()):
                return FileResponse(candidate)
            return FileResponse(index)

    return app


app = create_app()
