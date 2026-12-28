"""Routes de gestion et de téléchargement sécurisé des cours (/api/courses)."""

from __future__ import annotations

import os
import re
import sqlite3
import uuid
from pathlib import Path
from typing import Literal
from urllib.parse import quote as url_quote

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse

from ..config import Settings
from ..db import get_db, utc_now_iso
from ..schemas import CourseOut, CourseUpdate
from ..security import require_auth

router = APIRouter(
    prefix="/api/courses",
    tags=["courses"],
    dependencies=[Depends(require_auth)],
)

# Extensions autorisées -> type MIME imposé côté serveur (jamais de SVG ni de HTML)
ALLOWED_EXTENSIONS: dict[str, str] = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
}

INLINE_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp"}
STORED_NAME_RE = re.compile(r"^[0-9a-f]{32}\.[a-z0-9]{1,5}$")
CHUNK_SIZE = 1024 * 1024  # 1 Mo
DEFAULT_CATEGORY = "Cours général"


def _row_to_course(row: sqlite3.Row) -> CourseOut:
    ext = row["extension"].lower()
    return CourseOut(
        id=row["id"],
        title=row["title"],
        original_name=row["original_name"],
        mime_type=row["mime_type"],
        extension=ext,
        size_bytes=row["size_bytes"],
        category=row["category"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        previewable=ext in INLINE_EXTENSIONS,
    )


def _clean_category(raw: str | None) -> str:
    if raw is None:
        return DEFAULT_CATEGORY
    cleaned = " ".join(raw.strip().split())
    if not cleaned:
        return DEFAULT_CATEGORY
    if len(cleaned) > 60:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La catégorie ne peut pas dépasser 60 caractères.",
        )
    return cleaned


def _clean_filename_base(raw: str) -> str:
    # Retire les caractères de contrôle et séparateurs de chemin pour l'en-tête Content-Disposition
    base = Path(raw).name
    base = re.sub(r'[\x00-\x1f\x7f"\\/:*?<>|]+', "_", base).strip(" ._")
    return base or "cours"


def _check_magic_bytes(ext: str, header: bytes) -> bool:
    """Vérification légère de la signature binaire pour bloquer les fichiers déguisés."""
    if ext == ".pdf":
        return header.startswith(b"%PDF")
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in {".jpg", ".jpeg"}:
        return header.startswith(b"\xff\xd8\xff")
    if ext == ".gif":
        return header.startswith((b"GIF87a", b"GIF89a"))
    if ext == ".webp":
        return len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP"
    if ext == ".docx":
        return header.startswith(b"PK\x03\x04")
    if ext in {".txt", ".md"}:
        return b"\x00" not in header[:8192]
    return False


def _resolve_safe_upload_path(uploads_dir: Path, stored_name: str) -> Path:
    """Valide strictement stored_name et protège contre tout path traversal."""
    if not STORED_NAME_RE.match(stored_name):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fichier introuvable.")
    base_dir = uploads_dir.resolve()
    candidate = (base_dir / stored_name).resolve()
    if not candidate.is_relative_to(base_dir) or not candidate.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fichier introuvable.")
    return candidate


@router.get("", response_model=list[CourseOut])
def list_courses(
    category: str | None = Query(default=None, max_length=60),
    sort: Literal["date", "name", "category"] = Query(default="date"),
    order: Literal["asc", "desc"] = Query(default="desc"),
    conn: sqlite3.Connection = Depends(get_db),
) -> list[CourseOut]:
    """Liste les fichiers de cours filtrables par catégorie et triables."""
    sort_sql_map = {
        "date": "created_at",
        "name": "lower(title)",
        "category": "lower(category), lower(title)",
    }
    direction = "ASC" if order == "asc" else "DESC"
    sort_col = sort_sql_map[sort]
    if sort == "category":
        order_clause = f"lower(category) {direction}, lower(title) ASC, id DESC"
    else:
        order_clause = f"{sort_col} {direction}, id DESC"

    params: list[object] = []
    where = ""
    if category is not None and category.strip():
        where = "WHERE category = ?"
        params.append(category.strip())

    rows = conn.execute(
        f"SELECT id, title, original_name, stored_name, mime_type, extension, size_bytes, "
        f"category, created_at, updated_at FROM courses {where} ORDER BY {order_clause}",
        params,
    ).fetchall()
    return [_row_to_course(r) for r in rows]


@router.get("/latest", response_model=CourseOut | None)
def get_latest_course(conn: sqlite3.Connection = Depends(get_db)) -> CourseOut | None:
    """Renvoie le dernier cours ajouté (ou null s'il n'y en a aucun)."""
    row = conn.execute(
        "SELECT id, title, original_name, stored_name, mime_type, extension, size_bytes, "
        "category, created_at, updated_at FROM courses ORDER BY created_at DESC, id DESC LIMIT 1"
    ).fetchone()
    return _row_to_course(row) if row else None


@router.post("", response_model=CourseOut, status_code=status.HTTP_201_CREATED)
def upload_course(
    request: Request,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    category: str | None = Form(default=None),
    conn: sqlite3.Connection = Depends(get_db),
) -> CourseOut:
    """Enregistre un fichier de cours après validation stricte (extension, signature, taille)."""
    settings: Settings = request.app.state.settings
    original_raw = (file.filename or "").strip()
    original_name = Path(original_raw).name
    if not original_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nom de fichier manquant.")

    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed_str = ", ".join(sorted(e.lstrip(".") for e in ALLOWED_EXTENSIONS))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Type de fichier non autorisé ({ext or 'sans extension'}). Formats acceptés : {allowed_str}.",
        )

    cleaned_category = _clean_category(category)
    cleaned_title = (title or "").strip()
    if not cleaned_title:
        cleaned_title = Path(original_name).stem.strip() or original_name
    if len(cleaned_title) > 200:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le titre ne peut pas dépasser 200 caractères.",
        )

    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest_path = (settings.uploads_dir / stored_name).resolve()

    size_bytes = 0
    header_buf = bytearray()
    max_bytes = settings.max_upload_bytes

    try:
        with open(dest_path, "wb") as out:
            while True:
                chunk = file.file.read(CHUNK_SIZE)
                if not chunk:
                    break
                size_bytes += len(chunk)
                if size_bytes > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail=f"Fichier trop volumineux (limite : {settings.max_upload_mb} Mo).",
                    )
                if len(header_buf) < 8192:
                    need = 8192 - len(header_buf)
                    header_buf.extend(chunk[:need])
                out.write(chunk)

        if size_bytes == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Le fichier uploadé est vide.",
            )

        if not _check_magic_bytes(ext, bytes(header_buf)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Le contenu du fichier ne correspond pas à son extension.",
            )
    except Exception:
        if dest_path.exists():
            try:
                os.remove(dest_path)
            except OSError:
                pass
        raise
    finally:
        file.file.close()

    now = utc_now_iso()
    mime_type = ALLOWED_EXTENSIONS[ext]
    try:
        with conn:
            cursor = conn.execute(
                """
                INSERT INTO courses (
                  title, original_name, stored_name, mime_type, extension,
                  size_bytes, category, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    cleaned_title,
                    original_name,
                    stored_name,
                    mime_type,
                    ext,
                    size_bytes,
                    cleaned_category,
                    now,
                    now,
                ),
            )
            course_id = cursor.lastrowid
    except Exception:
        if dest_path.exists():
            try:
                os.remove(dest_path)
            except OSError:
                pass
        raise

    row = conn.execute(
        "SELECT id, title, original_name, stored_name, mime_type, extension, size_bytes, "
        "category, created_at, updated_at FROM courses WHERE id = ?",
        (course_id,),
    ).fetchone()
    return _row_to_course(row)


@router.patch("/{course_id}", response_model=CourseOut)
def update_course(
    course_id: int,
    payload: CourseUpdate,
    conn: sqlite3.Connection = Depends(get_db),
) -> CourseOut:
    """Renomme ou change la catégorie d'un cours existant."""
    existing = conn.execute(
        "SELECT id, title, category FROM courses WHERE id = ?", (course_id,)
    ).fetchone()
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cours introuvable.")

    new_title = payload.title if payload.title is not None else existing["title"]
    new_category = payload.category if payload.category is not None else existing["category"]
    now = utc_now_iso()

    with conn:
        conn.execute(
            "UPDATE courses SET title = ?, category = ?, updated_at = ? WHERE id = ?",
            (new_title, new_category, now, course_id),
        )

    row = conn.execute(
        "SELECT id, title, original_name, stored_name, mime_type, extension, size_bytes, "
        "category, created_at, updated_at FROM courses WHERE id = ?",
        (course_id,),
    ).fetchone()
    return _row_to_course(row)


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(
    course_id: int,
    request: Request,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    """Supprime l'entrée SQLite et le fichier physique associé."""
    settings: Settings = request.app.state.settings
    row = conn.execute("SELECT stored_name FROM courses WHERE id = ?", (course_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cours introuvable.")

    stored_name: str = row["stored_name"]
    with conn:
        conn.execute("DELETE FROM courses WHERE id = ?", (course_id,))

    # Suppression sécurisée du fichier physique (tolère un fichier déjà absent)
    if STORED_NAME_RE.match(stored_name):
        base_dir = settings.uploads_dir.resolve()
        candidate = (base_dir / stored_name).resolve()
        if candidate.is_relative_to(base_dir) and candidate.is_file():
            try:
                os.remove(candidate)
            except OSError:
                pass


@router.get("/{course_id}/file")
def get_course_file(
    course_id: int,
    request: Request,
    download: int = Query(default=0),
    conn: sqlite3.Connection = Depends(get_db),
) -> FileResponse:
    """Sert un fichier privé après vérification de session et anti-path traversal."""
    settings: Settings = request.app.state.settings
    row = conn.execute(
        "SELECT title, stored_name, mime_type, extension FROM courses WHERE id = ?",
        (course_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cours introuvable.")

    safe_path = _resolve_safe_upload_path(settings.uploads_dir, row["stored_name"])
    ext = row["extension"].lower()
    disposition = "inline" if (download == 0 and ext in INLINE_EXTENSIONS) else "attachment"

    download_stem = _clean_filename_base(row["title"])
    download_filename = f"{download_stem}{ext}"
    ascii_fallback = download_filename.encode("ascii", "ignore").decode("ascii") or f"cours{ext}"
    encoded_filename = url_quote(download_filename)

    headers = {
        "Content-Disposition": f'{disposition}; filename="{ascii_fallback}"; filename*=UTF-8\'\'{encoded_filename}',
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    }
    return FileResponse(
        path=safe_path,
        media_type=row["mime_type"],
        headers=headers,
    )
