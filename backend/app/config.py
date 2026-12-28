"""Configuration de l'application chargée depuis les variables d'environnement et .env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import dotenv_values

# Racine du dépôt (MP-Philo/)
REPO_ROOT = Path(__file__).resolve().parents[2]


class ConfigError(RuntimeError):
    """Erreur levée lorsqu'une variable de configuration critique est absente ou invalide."""


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "oui", "on"}


def _parse_int(value: str | None, default: int, name: str) -> int:
    if value is None or value.strip() == "":
        return default
    try:
        parsed = int(value.strip())
    except ValueError as exc:
        raise ConfigError(f"La variable {name} doit être un entier (reçu : {value!r}).") from exc
    if parsed <= 0:
        raise ConfigError(f"La variable {name} doit être strictement positive (reçu : {parsed}).")
    return parsed


def _resolve_path(raw: str | None, default: Path, base: Path) -> Path:
    if not raw or not raw.strip():
        return default.resolve()
    p = Path(raw.strip())
    if not p.is_absolute():
        p = base / p
    return p.resolve()


@dataclass(frozen=True)
class Settings:
    """Paramètres injectables de l'application (facilite l'isolation des tests)."""

    app_password_hash: str
    secret_key: str
    data_dir: Path
    frontend_dist: Path
    session_max_age_hours: int = 168
    cookie_secure: bool = False
    max_upload_mb: int = 50
    login_rate_limit: int = 5
    login_rate_window_seconds: int = 60
    default_content_dir: Path | None = None
    cookie_name: str = "mpphilo_session"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "app.db"

    @property
    def uploads_dir(self) -> Path:
        return self.data_dir / "uploads"

    @property
    def content_dir(self) -> Path:
        return self.data_dir / "content"

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def session_max_age_seconds(self) -> int:
        return self.session_max_age_hours * 3600


def load_settings(env_file: Path | None = None) -> Settings:
    """Charge la configuration depuis .env puis os.environ (l'environnement est prioritaire)."""
    target_env = env_file
    if target_env is None:
        raw_env_file = os.environ.get("ENV_FILE")
        target_env = Path(raw_env_file) if raw_env_file else REPO_ROOT / ".env"

    file_values: dict[str, str | None] = {}
    if target_env.is_file():
        file_values = dotenv_values(target_env, interpolate=False)

    def get(key: str) -> str | None:
        if key in os.environ:
            return os.environ[key]
        return file_values.get(key)

    app_password_hash = (get("APP_PASSWORD_HASH") or "").strip()
    secret_key = (get("SECRET_KEY") or "").strip()

    missing: list[str] = []
    if not app_password_hash:
        missing.append("APP_PASSWORD_HASH")
    if not secret_key:
        missing.append("SECRET_KEY")
    if missing:
        raise ConfigError(
            f"Configuration manquante : {', '.join(missing)}. "
            "Lancez `python setup_auth.py` pour générer votre mot de passe et votre clé secrète dans .env."
        )

    data_dir = _resolve_path(get("DATA_DIR"), REPO_ROOT / "data", REPO_ROOT)
    frontend_dist = _resolve_path(get("FRONTEND_DIST"), REPO_ROOT / "frontend" / "dist", REPO_ROOT)

    raw_default_content = get("DEFAULT_CONTENT_DIR")
    default_content_dir = (
        _resolve_path(raw_default_content, REPO_ROOT / "data" / "content", REPO_ROOT)
        if raw_default_content
        else None
    )

    return Settings(
        app_password_hash=app_password_hash,
        secret_key=secret_key,
        data_dir=data_dir,
        frontend_dist=frontend_dist,
        session_max_age_hours=_parse_int(get("SESSION_MAX_AGE_HOURS"), 168, "SESSION_MAX_AGE_HOURS"),
        cookie_secure=_parse_bool(get("COOKIE_SECURE"), False),
        max_upload_mb=_parse_int(get("MAX_UPLOAD_MB"), 50, "MAX_UPLOAD_MB"),
        login_rate_limit=_parse_int(get("LOGIN_RATE_LIMIT"), 5, "LOGIN_RATE_LIMIT"),
        login_rate_window_seconds=_parse_int(
            get("LOGIN_RATE_WINDOW_SECONDS"), 60, "LOGIN_RATE_WINDOW_SECONDS"
        ),
        default_content_dir=default_content_dir,
    )
