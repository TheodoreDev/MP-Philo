"""Point d'entrée FastAPI : fabrique create_app(settings), en-têtes de sécurité et fallback SPA."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import Settings, load_settings
from .db import init_db
from .routers import auth, content, courses, quotes
from .security import LoginRateLimiter, PasswordVerifier, SessionManager

logger = logging.getLogger("uvicorn.error")


def _safe_static_file(dist_dir: Path, relative_path: str) -> Path | None:
    """Résout un chemin dans frontend/dist en bloquant tout path traversal."""
    if not relative_path or relative_path.startswith("/"):
        return None
    base = dist_dir.resolve()
    candidate = (base / relative_path).resolve()
    if not candidate.is_relative_to(base) or not candidate.is_file():
        return None
    return candidate


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construit l'instance FastAPI avec une configuration injectable."""
    resolved_settings = settings if settings is not None else load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        init_db(resolved_settings)
        logger.info(
            "Démarrage MP-Philo — DATA_DIR=%s | FRONTEND_DIST=%s",
            resolved_settings.data_dir,
            resolved_settings.frontend_dist,
        )
        if not (resolved_settings.frontend_dist / "index.html").is_file():
            logger.warning(
                "Build frontend introuvable : %s/index.html absent.",
                resolved_settings.frontend_dist,
            )
        yield

    app = FastAPI(
        title="Les arcanes de la création — API",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )

    app.state.settings = resolved_settings
    app.state.password_verifier = PasswordVerifier(resolved_settings.app_password_hash)
    app.state.session_manager = SessionManager(resolved_settings)
    app.state.rate_limiter = LoginRateLimiter(
        max_attempts=resolved_settings.login_rate_limit,
        window_seconds=resolved_settings.login_rate_window_seconds,
    )

    # En-têtes de sécurité globaux
    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        return response

    # Routeurs API
    app.include_router(auth.router)
    app.include_router(quotes.router)
    app.include_router(courses.router)
    app.include_router(content.router)

    # Toute route /api/* non reconnue renvoie un 404 JSON (jamais index.html)
    @app.api_route(
        "/api/{rest:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
    )
    def api_not_found(rest: str) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={"detail": f"Route API introuvable : /api/{rest}"},
        )

    dist_dir = resolved_settings.frontend_dist
    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    # Fallback SPA + fichiers statiques racine de dist (favicon, etc.)
    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Route API introuvable : /{full_path}",
            )

        index_file = dist_dir / "index.html"
        if not index_file.is_file():
            return JSONResponse(
                status_code=status.HTTP_404_NOT_FOUND,
                content={
                    "detail": (
                        f"Build frontend introuvable ({dist_dir}). "
                        "En développement, utilisez le serveur Vite (`npm run dev`), "
                        "ou lancez `cd frontend && npm run build`."
                    )
                },
            )

        if full_path:
            static_candidate = _safe_static_file(dist_dir, full_path)
            if static_candidate is not None:
                return FileResponse(static_candidate)

        return FileResponse(index_file, media_type="text/html; charset=utf-8")

    return app


# Instance utilisée par Uvicorn (`uvicorn app.main:app --app-dir backend`)
# Créée uniquement lorsqu'importé directement par le serveur (les tests appellent create_app(settings)).
def _create_default_app() -> FastAPI:
    return create_app()


app: FastAPI
if __name__ != "__main__":
    import os

    if os.environ.get("MP_PHILO_SKIP_DEFAULT_APP") != "1":
        app = _create_default_app()
