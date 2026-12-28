"""Routes CRUD pour les citations (/api/quotes)."""

from __future__ import annotations

import random
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..db import get_db, utc_now_iso
from ..schemas import QuoteCreate, QuoteOut, QuoteUpdate, WorkId
from ..security import require_auth

router = APIRouter(
    prefix="/api/quotes",
    tags=["quotes"],
    dependencies=[Depends(require_auth)],
)


def _row_to_quote(row: sqlite3.Row) -> QuoteOut:
    return QuoteOut(
        id=row["id"],
        text=row["text"],
        analysis=row["analysis"],
        speaker=row["speaker"],
        page=row["page"],
        work=row["work"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


@router.get("", response_model=list[QuoteOut])
def list_quotes(
    work: WorkId | None = Query(default=None),
    q: str | None = Query(default=None, max_length=200),
    conn: sqlite3.Connection = Depends(get_db),
) -> list[QuoteOut]:
    """Liste les citations avec filtres optionnels par œuvre et recherche texte."""
    clauses: list[str] = []
    params: list[object] = []

    if work is not None:
        clauses.append("work = ?")
        params.append(work)

    if q is not None and q.strip():
        needle = f"%{q.strip().lower()}%"
        clauses.append(
            "(lower(text) LIKE ? OR lower(speaker) LIKE ? OR lower(page) LIKE ? OR lower(analysis) LIKE ?)"
        )
        params.extend([needle, needle, needle, needle])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(
        f"SELECT id, text, analysis, speaker, page, work, created_at, updated_at "
        f"FROM quotes {where} ORDER BY created_at DESC, id DESC",
        params,
    ).fetchall()
    return [_row_to_quote(r) for r in rows]


@router.get("/random", response_model=QuoteOut)
def get_random_quote(
    exclude: int | None = Query(default=None),
    conn: sqlite3.Connection = Depends(get_db),
) -> QuoteOut:
    """Renvoie une citation aléatoire (en excluant l'id fourni s'il existe d'autres citations)."""
    rows = conn.execute(
        "SELECT id, text, analysis, speaker, page, work, created_at, updated_at FROM quotes"
    ).fetchall()
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucune citation enregistrée.",
        )

    candidates = [r for r in rows if exclude is None or r["id"] != exclude]
    if not candidates:
        candidates = rows
    return _row_to_quote(random.choice(candidates))


@router.post("", response_model=QuoteOut, status_code=status.HTTP_201_CREATED)
def create_quote(
    payload: QuoteCreate,
    conn: sqlite3.Connection = Depends(get_db),
) -> QuoteOut:
    """Ajoute une nouvelle citation."""
    now = utc_now_iso()
    with conn:
        cursor = conn.execute(
            """
            INSERT INTO quotes (text, analysis, speaker, page, work, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (payload.text, payload.analysis, payload.speaker, payload.page, payload.work, now, now),
        )
        new_id = cursor.lastrowid

    row = conn.execute(
        "SELECT id, text, analysis, speaker, page, work, created_at, updated_at FROM quotes WHERE id = ?",
        (new_id,),
    ).fetchone()
    return _row_to_quote(row)


@router.put("/{quote_id}", response_model=QuoteOut)
def update_quote(
    quote_id: int,
    payload: QuoteUpdate,
    conn: sqlite3.Connection = Depends(get_db),
) -> QuoteOut:
    """Met à jour une citation existante."""
    existing = conn.execute("SELECT id FROM quotes WHERE id = ?", (quote_id,)).fetchone()
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Citation introuvable.")

    now = utc_now_iso()
    with conn:
        conn.execute(
            """
            UPDATE quotes
            SET text = ?, analysis = ?, speaker = ?, page = ?, work = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                payload.text,
                payload.analysis,
                payload.speaker,
                payload.page,
                payload.work,
                now,
                quote_id,
            ),
        )

    row = conn.execute(
        "SELECT id, text, analysis, speaker, page, work, created_at, updated_at FROM quotes WHERE id = ?",
        (quote_id,),
    ).fetchone()
    return _row_to_quote(row)


@router.delete("/{quote_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quote(
    quote_id: int,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    """Supprime une citation."""
    with conn:
        cursor = conn.execute("DELETE FROM quotes WHERE id = ?", (quote_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Citation introuvable.")
