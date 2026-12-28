"""Fixtures pytest communes : DATA_DIR isolé, hash Argon2 rapide, clients HTTP."""

from __future__ import annotations

import os
import shutil
import sys
from collections.abc import Iterator
from pathlib import Path

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "backend"))
os.environ["MP_PHILO_SKIP_DEFAULT_APP"] = "1"

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

TEST_PASSWORD = "motdepasse-securise-123"
TEST_SECRET = "secret-key-de-test-suffisamment-longue-0123456789"


@pytest.fixture(scope="session")
def fast_password_hash() -> str:
    """Hash Argon2id généré avec des paramètres faibles pour accélérer les tests."""
    hasher = PasswordHasher(time_cost=1, memory_cost=8192, parallelism=1)
    return hasher.hash(TEST_PASSWORD)


@pytest.fixture()
def test_settings(tmp_path: Path, fast_password_hash: str) -> Settings:
    data_dir = tmp_path / "data"
    content_dir = data_dir / "content"
    shutil.copytree(REPO_ROOT / "data" / "content", content_dir)
    (data_dir / "uploads").mkdir(parents=True, exist_ok=True)

    dist_dir = tmp_path / "dist"
    dist_dir.mkdir()
    (dist_dir / "index.html").write_text("<!doctype html><html><body>SPA OK</body></html>", encoding="utf-8")

    return Settings(
        app_password_hash=fast_password_hash,
        secret_key=TEST_SECRET,
        data_dir=data_dir,
        frontend_dist=dist_dir,
        session_max_age_hours=24,
        cookie_secure=False,
        max_upload_mb=1,
        login_rate_limit=5,
        login_rate_window_seconds=60,
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    app = create_app(test_settings)
    with TestClient(app) as tc:
        yield tc


@pytest.fixture()
def auth_client(test_settings: Settings) -> Iterator[TestClient]:
    app = create_app(test_settings)
    with TestClient(app) as tc:
        res = tc.post("/api/auth/login", json={"password": TEST_PASSWORD})
        assert res.status_code == 204
        yield tc
