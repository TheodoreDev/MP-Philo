"""Routes d'authentification (/api/auth/login, /logout, /me)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from ..config import Settings
from ..schemas import AuthMeResponse, LoginRequest
from ..security import LoginRateLimiter, PasswordVerifier, SessionManager, require_auth

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _client_ip(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


@router.post("/login", status_code=status.HTTP_204_NO_CONTENT)
def login(payload: LoginRequest, request: Request, response: Response) -> None:
    """Authentifie l'utilisateur et pose le cookie de session HttpOnly signé."""
    settings: Settings = request.app.state.settings
    limiter: LoginRateLimiter = request.app.state.rate_limiter
    verifier: PasswordVerifier = request.app.state.password_verifier
    session_manager: SessionManager = request.app.state.session_manager

    ip = _client_ip(request)
    # Le rate-limit est vérifié AVANT Argon2 pour empêcher la saturation CPU
    retry_after = limiter.check_and_record(ip)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Trop de tentatives. Réessayez dans {retry_after} s.",
            headers={"Retry-After": str(retry_after)},
        )

    if not verifier.verify(payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Mot de passe incorrect.",
        )

    limiter.reset(ip)
    token = session_manager.create_token()
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        max_age=settings.session_max_age_seconds,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_auth)],
)
def logout(request: Request, response: Response) -> None:
    """Supprime le cookie de session."""
    settings: Settings = request.app.state.settings
    response.delete_cookie(
        key=settings.cookie_name,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


@router.get(
    "/me",
    response_model=AuthMeResponse,
    dependencies=[Depends(require_auth)],
)
def me() -> AuthMeResponse:
    """Confirme que la session courante est valide."""
    return AuthMeResponse(authenticated=True)
