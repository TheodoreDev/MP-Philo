"""Tests de sécurité et d'authentification."""

from __future__ import annotations

import time

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.security import SessionManager
from conftest import TEST_PASSWORD


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/auth/me"),
        ("POST", "/api/auth/logout"),
        ("GET", "/api/quotes"),
        ("GET", "/api/quotes/random"),
        ("POST", "/api/quotes"),
        ("PUT", "/api/quotes/1"),
        ("DELETE", "/api/quotes/1"),
        ("GET", "/api/courses"),
        ("GET", "/api/courses/latest"),
        ("POST", "/api/courses"),
        ("PATCH", "/api/courses/1"),
        ("DELETE", "/api/courses/1"),
        ("GET", "/api/courses/1/file"),
        ("GET", "/api/content/mindmap"),
        ("GET", "/api/content/timeline"),
        ("GET", "/api/content/matrix"),
    ],
)
def test_protected_routes_require_auth(client: TestClient, method: str, path: str) -> None:
    res = client.request(method, path)
    assert res.status_code == 401


def test_login_logout_and_cookie_attributes(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"password": TEST_PASSWORD})
    assert res.status_code == 204
    set_cookie = res.headers.get("set-cookie", "").lower()
    assert "mpphilo_session=" in set_cookie
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie

    assert client.get("/api/auth/me").status_code == 200
    assert client.get("/api/auth/me").json() == {"authenticated": True}

    out = client.post("/api/auth/logout")
    assert out.status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_login_wrong_password(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"password": "mauvais-mot-de-passe"})
    assert res.status_code == 401
    assert "set-cookie" not in {k.lower() for k in res.headers}


def test_login_rate_limit_6th_attempt(client: TestClient) -> None:
    for _ in range(5):
        res = client.post("/api/auth/login", json={"password": "wrong"})
        assert res.status_code == 401

    blocked = client.post("/api/auth/login", json={"password": TEST_PASSWORD})
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1


def test_tampered_cookie_rejected(client: TestClient) -> None:
    client.cookies.set("mpphilo_session", "faux.token.altere")
    assert client.get("/api/quotes").status_code == 401


def test_expired_cookie_rejected(test_settings: Settings) -> None:
    short_settings = Settings(
        app_password_hash=test_settings.app_password_hash,
        secret_key=test_settings.secret_key,
        data_dir=test_settings.data_dir,
        frontend_dist=test_settings.frontend_dist,
        session_max_age_hours=1,
    )
    mgr = SessionManager(short_settings)
    token = mgr.create_token()
    # Force l'expiration immédiate en réglant _max_age = 0
    mgr._max_age = 0
    time.sleep(1.1)
    assert mgr.verify_token(token) is False


def test_password_hash_change_invalidates_session(test_settings: Settings) -> None:
    app1 = create_app(test_settings)
    with TestClient(app1) as c1:
        assert c1.post("/api/auth/login", json={"password": TEST_PASSWORD}).status_code == 204
        old_cookie = c1.cookies.get(test_settings.cookie_name)
        assert old_cookie

    new_hash = PasswordHasher(time_cost=1, memory_cost=8192, parallelism=1).hash("autre-mot-de-passe-456")
    new_settings = Settings(
        app_password_hash=new_hash,
        secret_key=test_settings.secret_key,
        data_dir=test_settings.data_dir,
        frontend_dist=test_settings.frontend_dist,
    )
    app2 = create_app(new_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(new_settings.cookie_name, old_cookie)
        assert c2.get("/api/auth/me").status_code == 401


def test_security_headers_present(client: TestClient) -> None:
    res = client.get("/")
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "SAMEORIGIN"
    assert res.headers.get("Referrer-Policy") == "same-origin"
