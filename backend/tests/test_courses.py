"""Tests d'upload, validation, service sécurisé anti-path traversal et suppression des cours."""

from __future__ import annotations

import sqlite3

from fastapi.testclient import TestClient

from app.config import Settings

MINIMAL_PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
MINIMAL_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def test_latest_course_empty(auth_client: TestClient) -> None:
    res = auth_client.get("/api/courses/latest")
    assert res.status_code == 200
    assert res.json() is None


def test_upload_preview_download_rename_delete(auth_client: TestClient, test_settings: Settings) -> None:
    up = auth_client.post(
        "/api/courses",
        files={"file": ("cours_platon.pdf", MINIMAL_PDF, "application/pdf")},
        data={"title": "Cours sur Ion", "category": "Platon"},
    )
    assert up.status_code == 201
    course = up.json()
    cid = course["id"]
    assert course["title"] == "Cours sur Ion"
    assert course["category"] == "Platon"
    assert course["previewable"] is True

    # Inline par défaut pour un PDF
    inline_res = auth_client.get(f"/api/courses/{cid}/file")
    assert inline_res.status_code == 200
    assert inline_res.headers["content-disposition"].startswith("inline;")
    assert inline_res.headers["x-content-type-options"] == "nosniff"
    assert inline_res.headers["cache-control"] == "private, no-store"
    assert inline_res.content == MINIMAL_PDF

    # Téléchargement forcé avec download=1
    dl_res = auth_client.get(f"/api/courses/{cid}/file", params={"download": 1})
    assert dl_res.status_code == 200
    assert dl_res.headers["content-disposition"].startswith("attachment;")

    # Latest
    latest = auth_client.get("/api/courses/latest")
    assert latest.status_code == 200
    assert latest.json()["id"] == cid

    # Renommage
    patched = auth_client.patch(f"/api/courses/{cid}", json={"title": "Ion & République X", "category": "Méthodologie"})
    assert patched.status_code == 200
    assert patched.json()["title"] == "Ion & République X"
    assert patched.json()["category"] == "Méthodologie"

    # Vérifier le fichier physique avant suppression
    files_before = [p for p in test_settings.uploads_dir.iterdir() if p.is_file()]
    assert len(files_before) == 1

    # Suppression -> retire aussi le fichier physique
    assert auth_client.delete(f"/api/courses/{cid}").status_code == 204
    files_after = [p for p in test_settings.uploads_dir.iterdir() if p.is_file()]
    assert len(files_after) == 0


def test_upload_rejects_bad_extension_and_svg_html(auth_client: TestClient) -> None:
    for fname in ("exploit.html", "vector.svg", "script.sh"):
        res = auth_client.post(
            "/api/courses",
            files={"file": (fname, b"<script>alert(1)</script>", "text/plain")},
        )
        assert res.status_code == 400


def test_upload_rejects_mismatched_magic_bytes(auth_client: TestClient) -> None:
    res = auth_client.post(
        "/api/courses",
        files={"file": ("faux.pdf", b"not a real pdf at all", "application/pdf")},
    )
    assert res.status_code == 400


def test_upload_rejects_oversized_file_without_residual(auth_client: TestClient, test_settings: Settings) -> None:
    # test_settings.max_upload_mb = 1 Mo
    big_pdf = MINIMAL_PDF + b"A" * (1024 * 1024 + 500)
    res = auth_client.post(
        "/api/courses",
        files={"file": ("gros.pdf", big_pdf, "application/pdf")},
    )
    assert res.status_code == 413
    assert [p for p in test_settings.uploads_dir.iterdir() if p.is_file()] == []


def test_path_traversal_tampered_stored_name_blocked(auth_client: TestClient, test_settings: Settings) -> None:
    up = auth_client.post(
        "/api/courses",
        files={"file": ("image.png", MINIMAL_PNG, "image/png")},
    )
    assert up.status_code == 201
    cid = up.json()["id"]

    conn = sqlite3.connect(test_settings.db_path)
    with conn:
        conn.execute("UPDATE courses SET stored_name = ? WHERE id = ?", ("../../etc/passwd", cid))
    conn.close()

    res = auth_client.get(f"/api/courses/{cid}/file")
    assert res.status_code == 404
