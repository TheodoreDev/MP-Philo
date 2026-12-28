"""Tests des fichiers JSON éditables, du 404 JSON API et du fallback SPA."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import Settings


def test_content_endpoints_valid(auth_client: TestClient) -> None:
    mm = auth_client.get("/api/content/mindmap")
    assert mm.status_code == 200
    assert len(mm.json()["branches"]) == 5
    assert sum(len(b["cards"]) for b in mm.json()["branches"]) == 15

    tl = auth_client.get("/api/content/timeline")
    assert tl.status_code == 200
    assert len(tl.json()["steps"]) == 6

    mx = auth_client.get("/api/content/matrix")
    assert mx.status_code == 200
    assert len(mx.json()["quadrants"]) == 4
    assert len(mx.json()["thinkers"]) == 18


def test_content_whitelist(auth_client: TestClient) -> None:
    assert auth_client.get("/api/content/seed_quotes").status_code == 404
    assert auth_client.get("/api/content/unknown").status_code == 404
    assert auth_client.get("/api/content/../app").status_code == 404


def test_content_invalid_json_returns_explicit_500(auth_client: TestClient, test_settings: Settings) -> None:
    (test_settings.content_dir / "timeline.json").write_text("{json cassé", encoding="utf-8")
    res = auth_client.get("/api/content/timeline")
    assert res.status_code == 500
    assert "timeline.json" in res.json()["detail"]


def test_unknown_api_route_returns_json_404(client: TestClient) -> None:
    res = client.get("/api/inconnu/xyz")
    assert res.status_code == 404
    assert res.headers["content-type"].startswith("application/json")
    assert "detail" in res.json()


def test_spa_fallback_serves_index(client: TestClient) -> None:
    res = client.get("/cartes-mentales")
    assert res.status_code == 200
    assert "SPA OK" in res.text
