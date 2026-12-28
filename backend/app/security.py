"""Sécurité : Argon2id, jetons de session signés, dépendance require_auth et rate-limiter."""

from __future__ import annotations

import hashlib
import math
import threading
import time
from collections import deque

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request, status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from .config import Settings

SESSION_SALT = "mp-philo-session"


def password_hash_fingerprint(password_hash: str) -> str:
    """Empreinte courte du hash Argon2 pour révoquer les sessions si le mot de passe change."""
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()[:16]


class PasswordVerifier:
    """Vérifie le mot de passe utilisateur contre le hash Argon2id configuré."""

    def __init__(self, password_hash: str) -> None:
        self._hash = password_hash
        self._hasher = PasswordHasher()

    def verify(self, plain_password: str) -> bool:
        try:
            return self._hasher.verify(self._hash, plain_password)
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            return False


class SessionManager:
    """Génère et valide des tokens de session signés (itsdangerous)."""

    def __init__(self, settings: Settings) -> None:
        self._serializer = URLSafeTimedSerializer(settings.secret_key, salt=SESSION_SALT)
        self._max_age = settings.session_max_age_seconds
        self._pwd_fp = password_hash_fingerprint(settings.app_password_hash)

    def create_token(self) -> str:
        payload = {"sub": "owner", "pwd": self._pwd_fp}
        return self._serializer.dumps(payload)

    def verify_token(self, token: str | None) -> bool:
        if not token:
            return False
        try:
            payload = self._serializer.loads(token, max_age=self._max_age)
        except (BadSignature, SignatureExpired):
            return False
        if not isinstance(payload, dict):
            return False
        return payload.get("sub") == "owner" and payload.get("pwd") == self._pwd_fp


class LoginRateLimiter:
    """Rate-limiter en mémoire à fenêtre glissante par adresse IP."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 60) -> None:
        self._max_attempts = max_attempts
        self._window = window_seconds
        self._attempts: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _prune(self, ip: str, now: float) -> deque[float]:
        dq = self._attempts.setdefault(ip, deque())
        cutoff = now - self._window
        while dq and dq[0] <= cutoff:
            dq.popleft()
        return dq

    def check_and_record(self, ip: str) -> int | None:
        """
        Vérifie si l'IP est limitée. Si oui, renvoie Retry-After (secondes).
        Sinon, enregistre la tentative et renvoie None.
        """
        now = time.monotonic()
        with self._lock:
            dq = self._prune(ip, now)
            if len(dq) >= self._max_attempts:
                retry_after = max(1, math.ceil(dq[0] + self._window - now))
                return retry_after
            dq.append(now)
            # Nettoyage opportuniste des entrées inactives pour limiter la RAM
            if len(self._attempts) > 1024:
                cutoff = now - self._window
                stale = [k for k, v in self._attempts.items() if not v or v[-1] <= cutoff]
                for k in stale:
                    del self._attempts[k]
            return None

    def reset(self, ip: str) -> None:
        """Réinitialise le compteur d'une IP après une connexion réussie."""
        with self._lock:
            self._attempts.pop(ip, None)


def require_auth(request: Request) -> None:
    """Dépendance FastAPI protégeant toutes les routes API privées."""
    settings: Settings = request.app.state.settings
    session_manager: SessionManager = request.app.state.session_manager
    token = request.cookies.get(settings.cookie_name)
    if not session_manager.verify_token(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise.",
        )
