#!/usr/bin/env python3
"""Script CLI pour définir ou renouveler le mot de passe et la clé secrète dans .env.

Exemples :
  python setup_auth.py
  python setup_auth.py --keep-secret
  python setup_auth.py --env-file /chemin/.env --password-stdin <<< "mon-mot-de-passe-long"
"""

from __future__ import annotations

import argparse
import getpass
import os
import re
import secrets
import sys
from pathlib import Path

from argon2 import PasswordHasher

MIN_PASSWORD_LENGTH = 10
SCRIPT_DIR = Path(__file__).resolve().parent


def _read_password(from_stdin: bool) -> str:
    if from_stdin:
        password = sys.stdin.readline().rstrip("\r\n")
        if len(password) < MIN_PASSWORD_LENGTH:
            raise SystemExit(
                f"Erreur : le mot de passe doit contenir au moins {MIN_PASSWORD_LENGTH} caractères."
            )
        return password

    while True:
        first = getpass.getpass(f"Nouveau mot de passe (min. {MIN_PASSWORD_LENGTH} caractères) : ")
        if len(first) < MIN_PASSWORD_LENGTH:
            print(f"Mot de passe trop court ({len(first)} < {MIN_PASSWORD_LENGTH}). Réessayez.")
            continue
        second = getpass.getpass("Confirmez le mot de passe : ")
        if first != second:
            print("Les deux mots de passe ne correspondent pas. Réessayez.")
            continue
        return first


def _extract_existing_secret(lines: list[str]) -> str | None:
    pattern = re.compile(r"^\s*SECRET_KEY\s*=\s*(.*)\s*$")
    for line in lines:
        m = pattern.match(line)
        if m:
            raw = m.group(1).strip()
            if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in {"'", '"'}:
                raw = raw[1:-1]
            return raw or None
    return None


def _update_env_lines(lines: list[str], updates: dict[str, str]) -> list[str]:
    found: set[str] = set()
    key_pattern = re.compile(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=")
    new_lines: list[str] = []

    for line in lines:
        m = key_pattern.match(line)
        if m and m.group(1) in updates:
            key = m.group(1)
            new_lines.append(f"{key}='{updates[key]}'\n")
            found.add(key)
        else:
            new_lines.append(line if line.endswith("\n") else line + "\n")

    for key, value in updates.items():
        if key not in found:
            new_lines.append(f"{key}='{value}'\n")

    return new_lines


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Initialise ou met à jour APP_PASSWORD_HASH (Argon2id) et SECRET_KEY dans .env."
    )
    parser.add_argument(
        "--env-file",
        type=Path,
        default=SCRIPT_DIR / ".env",
        help="Chemin du fichier .env cible (défaut : ./.env).",
    )
    parser.add_argument(
        "--password-stdin",
        action="store_true",
        help="Lit le mot de passe depuis l'entrée standard (utile pour les scripts).",
    )
    parser.add_argument(
        "--keep-secret",
        action="store_true",
        help="Conserve la SECRET_KEY existante si elle est déjà définie dans le .env.",
    )
    args = parser.parse_args()

    password = _read_password(args.password_stdin)

    hasher = PasswordHasher()
    password_hash = hasher.hash(password)

    env_path: Path = args.env_file.expanduser().resolve()
    example_path = SCRIPT_DIR / ".env.example"

    if env_path.is_file():
        lines = env_path.read_text(encoding="utf-8").splitlines(keepends=True)
    elif example_path.is_file():
        lines = example_path.read_text(encoding="utf-8").splitlines(keepends=True)
    else:
        lines = []

    existing_secret = _extract_existing_secret(lines)
    if args.keep_secret and existing_secret:
        secret_key = existing_secret
        secret_msg = "SECRET_KEY conservée."
    else:
        secret_key = secrets.token_urlsafe(48)
        secret_msg = "Nouvelle SECRET_KEY générée."

    updated = _update_env_lines(
        lines,
        {
            "APP_PASSWORD_HASH": password_hash,
            "SECRET_KEY": secret_key,
        },
    )

    env_path.parent.mkdir(parents=True, exist_ok=True)
    env_path.write_text("".join(updated), encoding="utf-8")
    try:
        os.chmod(env_path, 0o600)
    except OSError:
        pass

    print(f"Authentification configurée avec succès dans {env_path} (permissions 600).")
    print(f"Hash Argon2id écrit entre guillemets simples. {secret_msg}")
    print("Note : tout changement de mot de passe invalide immédiatement les sessions actives.")


if __name__ == "__main__":
    main()
