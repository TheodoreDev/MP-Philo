"""Routeur servant les fichiers JSON éditables des cartes mentales (/api/content/{name})."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import ValidationError

from ..config import Settings
from ..content_models import CONTENT_MODELS
from ..security import require_auth

router = APIRouter(
    prefix="/api/content",
    tags=["content"],
    dependencies=[Depends(require_auth)],
)

# Liste blanche stricte des contenus exposés
ALLOWED_CONTENT = frozenset(CONTENT_MODELS.keys())


@router.get("/{name}")
def get_content(name: str, request: Request) -> dict[str, Any]:
    """Lit et valide à chaque requête le fichier data/content/{name}.json."""
    if name not in ALLOWED_CONTENT:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Contenu inconnu : {name!r}.",
        )

    settings: Settings = request.app.state.settings
    filename = f"{name}.json"
    file_path = (settings.content_dir / filename).resolve()
    if not file_path.is_relative_to(settings.content_dir.resolve()) or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Le fichier de contenu {filename} est introuvable dans {settings.content_dir}.",
        )

    try:
        raw = json.loads(file_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"JSON invalide dans {filename} (ligne {exc.lineno}, colonne {exc.colno}) : {exc.msg}",
        ) from exc

    model_cls = CONTENT_MODELS[name]
    try:
        validated = model_cls.model_validate(raw)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Schéma invalide dans {filename} : {exc}",
        ) from exc

    return validated.model_dump()
