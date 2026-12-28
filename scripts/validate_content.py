#!/usr/bin/env python3
"""Valide la syntaxe et les contraintes référentielles de data/content/*.json."""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "backend"))

from pydantic import ValidationError  # noqa: E402

from app.content_models import CONTENT_MODELS, SeedQuotesContent  # noqa: E402


def main() -> int:
    content_dir = REPO_ROOT / "data" / "content"
    targets = {**CONTENT_MODELS, "seed_quotes": SeedQuotesContent}
    errors = 0

    for name, model_cls in targets.items():
        path = content_dir / f"{name}.json"
        if not path.is_file():
            print(f"[ERREUR] Fichier manquant : {path}")
            errors += 1
            continue
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            parsed = model_cls.model_validate(raw)
        except json.JSONDecodeError as exc:
            print(f"[ERREUR] JSON invalide dans {path.name} (l.{exc.lineno}, col.{exc.colno}) : {exc.msg}")
            errors += 1
            continue
        except ValidationError as exc:
            print(f"[ERREUR] Schéma invalide dans {path.name} :\n{exc}")
            errors += 1
            continue

        if name == "mindmap":
            nb_cards = sum(len(b.cards) for b in parsed.branches)
            print(f"[OK] {path.name} ({len(parsed.branches)} branches, {nb_cards} notions)")
        elif name == "timeline":
            print(f"[OK] {path.name} ({len(parsed.steps)} étapes)")
        elif name == "matrix":
            print(f"[OK] {path.name} ({len(parsed.quadrants)} quadrants, {len(parsed.thinkers)} penseurs)")
        elif name == "seed_quotes":
            print(f"[OK] {path.name} ({len(parsed.quotes)} citations)")

    if errors:
        print(f"\nÉchec : {errors} fichier(s) invalide(s).")
        return 1
    print("\nTous les fichiers de contenu sont valides.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
