"""Tests CRUD, validation et tirage aléatoire des citations."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_seed_quotes_loaded(auth_client: TestClient) -> None:
    res = auth_client.get("/api/quotes")
    assert res.status_code == 200
    items = res.json()
    assert len(items) >= 12
    works = {q["work"] for q in items}
    assert works == {"platon", "zola", "woolf"}


def test_quotes_crud_and_validation(auth_client: TestClient) -> None:
    # Œuvre invalide -> 422
    bad = auth_client.post(
        "/api/quotes",
        json={"text": "Citation", "work": "aristote"},
    )
    assert bad.status_code == 422

    # Création valide
    created = auth_client.post(
        "/api/quotes",
        json={
            "text": "  Il faut cultiver son jardin.  ",
            "analysis": "Test d'analyse",
            "speaker": "Candide",
            "page": "p. 99",
            "work": "zola",
        },
    )
    assert created.status_code == 201
    q = created.json()
    assert q["text"] == "Il faut cultiver son jardin."
    qid = q["id"]

    # Recherche et filtre par œuvre
    filtered = auth_client.get("/api/quotes", params={"work": "zola", "q": "jardin"})
    assert filtered.status_code == 200
    assert any(item["id"] == qid for item in filtered.json())

    # Mise à jour
    updated = auth_client.put(
        f"/api/quotes/{qid}",
        json={
            "text": "Texte modifié",
            "analysis": "Analyse modifiée",
            "speaker": "Sandoz",
            "page": "Chap. XII",
            "work": "zola",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["text"] == "Texte modifié"

    # Suppression
    deleted = auth_client.delete(f"/api/quotes/{qid}")
    assert deleted.status_code == 204
    assert auth_client.delete(f"/api/quotes/{qid}").status_code == 404


def test_random_quote_exclude(auth_client: TestClient) -> None:
    items = auth_client.get("/api/quotes").json()
    first_id = items[0]["id"]
    for _ in range(10):
        res = auth_client.get("/api/quotes/random", params={"exclude": first_id})
        assert res.status_code == 200
        assert res.json()["id"] != first_id


def test_random_quote_empty_returns_404(auth_client: TestClient) -> None:
    for q in auth_client.get("/api/quotes").json():
        assert auth_client.delete(f"/api/quotes/{q['id']}").status_code == 204
    assert auth_client.get("/api/quotes/random").status_code == 404
