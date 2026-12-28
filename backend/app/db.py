"""Gestion de la base SQLite (connexions par requête, migrations PRAGMA user_version, seed)."""

from __future__ import annotations

import json
import shutil
import sqlite3
from collections.abc import Iterator
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Request

from .config import Settings
from .content_models import SeedQuotesContent

MIGRATION_1_SQL = """
CREATE TABLE quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL CHECK (length(trim(text)) > 0),
  analysis TEXT NOT NULL DEFAULT '',
  speaker TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',
  work TEXT NOT NULL CHECK (work IN ('platon','zola','woolf')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_quotes_work ON quotes(work);

CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  extension TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'Cours général',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_courses_created ON courses(created_at DESC);

CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
"""


def utc_now_iso() -> str:
    """Horodatage ISO 8601 UTC."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn


def ensure_data_dirs(settings: Settings) -> None:
    """Crée les répertoires persistants et copie le contenu par défaut si absent."""
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    if (
        not settings.content_dir.exists()
        and settings.default_content_dir is not None
        and settings.default_content_dir.is_dir()
    ):
        shutil.copytree(settings.default_content_dir, settings.content_dir)
    else:
        settings.content_dir.mkdir(parents=True, exist_ok=True)


def init_db(settings: Settings) -> None:
    """Exécute les migrations SQLite et le seed initial des citations si nécessaire."""
    ensure_data_dirs(settings)
    conn = connect(settings.db_path)
    try:
        version = int(conn.execute("PRAGMA user_version;").fetchone()[0])
        if version < 1:
            with conn:
                conn.executescript(MIGRATION_1_SQL)
                conn.execute("PRAGMA user_version = 1;")

        _seed_quotes_if_needed(conn, settings.content_dir / "seed_quotes.json")
    finally:
        conn.close()


def _seed_quotes_if_needed(conn: sqlite3.Connection, seed_path: Path) -> None:
    row = conn.execute("SELECT value FROM app_meta WHERE key = 'quotes_seeded'").fetchone()
    if row is not None:
        return

    now = utc_now_iso()
    quotes_to_insert: list[tuple[str, str, str, str, str, str, str]] = []
    if seed_path.is_file():
        raw = json.loads(seed_path.read_text(encoding="utf-8"))
        parsed = SeedQuotesContent.model_validate(raw)
        for q in parsed.quotes:
            quotes_to_insert.append(
                (q.text.strip(), q.analysis.strip(), q.speaker.strip(), q.page.strip(), q.work, now, now)
            )

    with conn:
        if quotes_to_insert:
            conn.executemany(
                """
                INSERT INTO quotes (text, analysis, speaker, page, work, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                quotes_to_insert,
            )
        conn.execute(
            "INSERT INTO app_meta (key, value) VALUES ('quotes_seeded', '1')"
        )


def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    """Dépendance FastAPI fournissant une connexion SQLite dédiée à la requête."""
    settings: Settings = request.app.state.settings
    conn = connect(settings.db_path)
    try:
        yield conn
    finally:
        conn.close()
