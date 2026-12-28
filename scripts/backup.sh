#!/usr/bin/env bash
# Sauvegarde cohérente de la plateforme MP-Philo (snapshot SQLite à chaud + uploads + JSON).
# Usage :
#   ./scripts/backup.sh
#   ./scripts/backup.sh --include-env   # inclut également le fichier .env (à stocker en lieu sûr !)

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${DATA_DIR:-$REPO_ROOT/data}"
BACKUP_DIR="${BACKUP_DIR:-$REPO_ROOT/backups}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
INCLUDE_ENV=0

if [[ "${1:-}" == "--include-env" ]]; then
  INCLUDE_ENV=1
fi

mkdir -p "$BACKUP_DIR"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

# 1. Snapshot cohérent à chaud de la base SQLite (compatible mode WAL)
if [[ -f "$DATA_DIR/app.db" ]]; then
  python3 - "$DATA_DIR/app.db" "$TMP_DIR/app.db" <<'PY'
import sqlite3, sys
src_path, dst_path = sys.argv[1], sys.argv[2]
src = sqlite3.connect(src_path)
dst = sqlite3.connect(dst_path)
with dst:
    src.backup(dst)
dst.close()
src.close()
PY
fi

# 2. Copie des fichiers de contenu et des uploads
mkdir -p "$TMP_DIR/data"
[[ -d "$DATA_DIR/content" ]] && cp -a "$DATA_DIR/content" "$TMP_DIR/data/content"
[[ -d "$DATA_DIR/uploads" ]] && cp -a "$DATA_DIR/uploads" "$TMP_DIR/data/uploads"
[[ -f "$TMP_DIR/app.db" ]] && mv "$TMP_DIR/app.db" "$TMP_DIR/data/app.db"

if [[ "$INCLUDE_ENV" -eq 1 && -f "$REPO_ROOT/.env" ]]; then
  cp -a "$REPO_ROOT/.env" "$TMP_DIR/.env"
fi

ARCHIVE="$BACKUP_DIR/mp-philo-$TIMESTAMP.tar.gz"
tar -czf "$ARCHIVE" -C "$TMP_DIR" .
chmod 600 "$ARCHIVE"
echo "Sauvegarde créée : $ARCHIVE"
