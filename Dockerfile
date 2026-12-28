# ==============================================================================
# Stage 1 : Build statique React/Vite (multi-arch : amd64 / arm64)
# ==============================================================================
FROM node:22-alpine AS frontend-builder

WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==============================================================================
# Stage 2 : Runtime Python léger (FastAPI + Uvicorn, non-root)
# ==============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATA_DIR=/app/data \
    DEFAULT_CONTENT_DIR=/app/default_content \
    FRONTEND_DIST=/app/frontend/dist \
    FORWARDED_ALLOW_IPS=127.0.0.1

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend/app ./backend/app
COPY setup_auth.py ./setup_auth.py
COPY scripts/ ./scripts/
COPY data/content ./default_content
COPY --from=frontend-builder /build/dist ./frontend/dist

# Création d'un utilisateur non-root (UID 1000) pour correspondre à l'hôte Raspberry Pi
RUN useradd --create-home --uid 1000 appuser \
    && mkdir -p /app/data/uploads \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/', timeout=4)" || exit 1

CMD ["sh", "-c", "exec uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips \"$FORWARDED_ALLOW_IPS\""]
