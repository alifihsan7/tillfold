"""OAuth 2.1 for AI apps: public clients, PKCE, and a consent page inside Tillfold."""
import base64
import hashlib
import hmac
import re
import secrets
import time
from typing import Literal, Optional
from urllib.parse import parse_qs, urlencode, urlsplit

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.rate_limit import SimpleRateLimiter
from app.db.session import get_db
from app.models.mcp import McpClient, McpGrant
from app.models.user import User

CODE_SECONDS = 120
REQUEST_SECONDS = 900
ACCESS_SECONDS = 3600
REFRESH_SECONDS = 90 * 24 * 3600
REQUEST_AUDIENCE = "mcp-consent"
SCOPES = ["read", "write"]
APP_SCHEMES = {"cursor", "vscode", "vscode-insiders", "claude"}
LOOPBACK = {"localhost", "127.0.0.1", "::1"}

register_limiter = SimpleRateLimiter(max_requests=10, window_seconds=60)
token_limiter = SimpleRateLimiter(max_requests=60, window_seconds=60)

router = APIRouter(include_in_schema=False)
api = APIRouter(include_in_schema=False)


def base_url() -> str:
    return settings.APP_BASE_URL.rstrip("/")


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def oauth_error(code: str, description: str, status: int = 400):
    return JSONResponse({"error": code, "error_description": description}, status_code=status,
                        headers={"Cache-Control": "no-store"})


@router.get("/.well-known/oauth-protected-resource")
@router.get("/.well-known/oauth-protected-resource/mcp")
def protected_resource():
    return {"resource": f"{base_url()}/mcp", "authorization_servers": [base_url()],
            "scopes_supported": SCOPES, "bearer_methods_supported": ["header"], "resource_name": "Tillfold"}


@router.get("/.well-known/oauth-authorization-server")
@router.get("/.well-known/oauth-authorization-server/mcp")
def authorization_server():
    return {
        "issuer": base_url(),
        "authorization_endpoint": f"{base_url()}/oauth/authorize",
        "token_endpoint": f"{base_url()}/oauth/token",
        "registration_endpoint": f"{base_url()}/oauth/register",
        "response_types_supported": ["code"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "code_challenge_methods_supported": ["S256"],
        "token_endpoint_auth_methods_supported": ["none"],
        "scopes_supported": SCOPES,
        "authorization_response_iss_parameter_supported": True,
    }


@router.get("/.well-known/{path:path}")
def unknown_well_known(path: str):
    # Without this the static fallback answers discovery probes with the landing page.
    return JSONResponse({"detail": "Not Found"}, status_code=404)


def valid_redirect(uri) -> bool:
    if not isinstance(uri, str) or len(uri) > 500 or not re.fullmatch(r"[\x21-\x7e]+", uri) or "\\" in uri:
        return False
    try:
        parts = urlsplit(uri)
        host = parts.hostname
    except ValueError:
        return False
    if parts.fragment or parts.username is not None or not host:
        return False
    return parts.scheme == "https" or parts.scheme in APP_SCHEMES or (parts.scheme == "http" and host in LOOPBACK)


def redirect_registered(uri: str, registered: list) -> bool:
    if uri in registered:
        return True
    # Desktop apps open a random local port on every sign-in (RFC 8252 7.3).
    if not valid_redirect(uri):
        return False
    wanted = urlsplit(uri)
    if wanted.scheme != "http":
        return False
    return any(wanted._replace(netloc=wanted.hostname) == known._replace(netloc=known.hostname)
               for known in map(urlsplit, registered) if known.scheme == "http")


@router.post("/oauth/register")
async def register_client(request: Request, db: Session = Depends(get_db)):
    register_limiter.check(request)
    body = await request.body()
    try:
        data = await request.json() if len(body) <= 20_000 else None
    except ValueError:
        data = None
    if not isinstance(data, dict):
        return oauth_error("invalid_client_metadata", "Body must be a JSON object.")
    uris = data.get("redirect_uris")
    if not isinstance(uris, list) or not 1 <= len(uris) <= 10 or not all(valid_redirect(uri) for uri in uris):
        return oauth_error("invalid_redirect_uri", "redirect_uris must use https or a local address.")
    name = data.get("client_name")
    name = "".join(ch for ch in name if ch.isprintable()).strip()[:100] if isinstance(name, str) else ""
    client = McpClient(id=secrets.token_urlsafe(24), name=name or "Aplikasi AI", redirect_uris=uris)
    db.add(client)
    db.commit()
    return JSONResponse({
        "client_id": client.id, "client_id_issued_at": int(time.time()), "client_name": client.name,
        "redirect_uris": uris, "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"], "token_endpoint_auth_method": "none",
    }, status_code=201, headers={"Cache-Control": "no-store"})


def with_params(uri: str, **params) -> str:
    params = {key: value for key, value in params.items() if value is not None}
    return f"{uri}{'&' if '?' in uri else '?'}{urlencode({**params, 'iss': base_url()})}"


def wrong_resource(resource: Optional[str]) -> bool:
    return bool(resource) and resource.rstrip("/") not in (f"{base_url()}/mcp", base_url())


@router.get("/oauth/authorize")
def authorize(request: Request, db: Session = Depends(get_db)):
    params = request.query_params
    redirect_uri = params.get("redirect_uri", "")
    client = db.get(McpClient, params.get("client_id", ""))
    # Never bounce to an address the app did not register.
    if client is None or not redirect_registered(redirect_uri, client.redirect_uris):
        return JSONResponse({"detail": "Aplikasi AI ini tidak dikenal. Hapus koneksinya lalu hubungkan ulang."}, status_code=400)
    state = params.get("state")
    challenge = params.get("code_challenge", "")
    error = None
    if params.get("response_type") != "code":
        error = "unsupported_response_type"
    elif params.get("code_challenge_method") != "S256" or not re.fullmatch(r"[A-Za-z0-9_-]{43}", challenge):
        error = "invalid_request"
    elif wrong_resource(params.get("resource")):
        error = "invalid_target"
    if error:
        return RedirectResponse(with_params(redirect_uri, error=error, state=state), status_code=302)
    ticket = jwt.encode({
        "aud": REQUEST_AUDIENCE, "exp": int(time.time()) + REQUEST_SECONDS, "client_id": client.id,
        "redirect_uri": redirect_uri, "state": state, "challenge": challenge, "scope": params.get("scope") or "",
    }, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return RedirectResponse(f"/hubungkan?{urlencode({'request': ticket})}", status_code=302)


class ConsentTicket(BaseModel):
    request: str


class ConsentDecision(ConsentTicket):
    access: Literal["read", "write"]


def read_ticket(ticket: str, db: Session):
    try:
        claims = jwt.decode(ticket, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM], audience=REQUEST_AUDIENCE)
    except jwt.PyJWTError:
        raise HTTPException(400, "Permintaan ini sudah kedaluwarsa. Ulangi dari aplikasi AI.")
    client = db.get(McpClient, claims["client_id"])
    if client is None:
        raise HTTPException(400, "Aplikasi AI ini tidak dikenal. Hubungkan ulang dari aplikasinya.")
    return claims, client


@api.post("/request")
def consent_request(payload: ConsentTicket, db: Session = Depends(get_db)):
    claims, client = read_ticket(payload.request, db)
    host = urlsplit(claims["redirect_uri"]).hostname
    return {"client_name": client.name, "host": "komputer ini" if host in LOOPBACK else host,
            "write_allowed": write_allowed(claims)}


def write_allowed(claims: dict) -> bool:
    scopes = claims["scope"].split()
    return "write" in scopes or "read" not in scopes


@api.post("/approve")
def approve(payload: ConsentDecision, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    claims, client = read_ticket(payload.request, db)
    code = secrets.token_urlsafe(32)
    db.add(McpGrant(
        user_id=user.id, client_id=client.id,
        can_write=int(payload.access == "write" and write_allowed(claims)),
        session_version=user.session_version, redirect_uri=claims["redirect_uri"], code_challenge=claims["challenge"],
        code_hash=digest(code), code_expires=int(time.time()) + CODE_SECONDS,
    ))
    db.commit()
    return {"redirect": with_params(claims["redirect_uri"], code=code, state=claims["state"])}


@router.post("/oauth/token")
async def token(request: Request, db: Session = Depends(get_db)):
    token_limiter.check(request)
    body = await request.body()
    if len(body) > 20_000:
        return oauth_error("invalid_request", "Request body is too large.")
    form = {key: values[0] for key, values in parse_qs(body.decode("utf-8", "replace")).items()}
    now = int(time.time())
    if wrong_resource(form.get("resource")):
        return oauth_error("invalid_target", "Unknown resource.")
    if form.get("grant_type") == "authorization_code":
        column, expiry, secret = McpGrant.code_hash, McpGrant.code_expires, form.get("code", "")
    elif form.get("grant_type") == "refresh_token":
        column, expiry, secret = McpGrant.refresh_hash, McpGrant.refresh_expires, form.get("refresh_token", "")
    else:
        return oauth_error("unsupported_grant_type", "Use authorization_code or refresh_token.")

    grant = db.query(McpGrant).filter(column == digest(secret), expiry > now).with_for_update().first()
    if grant is None or grant.client_id != form.get("client_id"):
        return oauth_error("invalid_grant", "The code or token is invalid or expired.")
    if form["grant_type"] == "authorization_code":
        proof = base64.urlsafe_b64encode(hashlib.sha256(form.get("code_verifier", "").encode()).digest()).rstrip(b"=").decode()
        if not hmac.compare_digest(proof, grant.code_challenge) or form.get("redirect_uri") != grant.redirect_uri:
            return oauth_error("invalid_grant", "code_verifier or redirect_uri does not match.")
    if not grant_user(db, grant):
        return oauth_error("invalid_grant", "The connection has been revoked.")

    access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    # Matching the old hash again makes a code or refresh token usable only once.
    claimed = db.query(McpGrant).filter(McpGrant.id == grant.id, column == digest(secret)).update({
        "code_hash": None, "code_expires": None,
        "access_hash": digest(access), "access_expires": now + ACCESS_SECONDS,
        "refresh_hash": digest(refresh), "refresh_expires": now + REFRESH_SECONDS,
    }, synchronize_session=False)
    db.commit()
    if not claimed:
        return oauth_error("invalid_grant", "The code or token was already used.")
    db.refresh(grant)
    return JSONResponse({
        "access_token": access, "token_type": "Bearer", "expires_in": ACCESS_SECONDS, "refresh_token": refresh,
        "scope": "read write" if grant.can_write else "read",
    }, headers={"Cache-Control": "no-store"})


def grant_user(db: Session, grant: McpGrant) -> Optional[User]:
    user = db.get(User, grant.user_id)
    return user if user and user.is_active and user.session_version == grant.session_version else None


def grant_for_token(db: Session, access_token: str) -> Optional[McpGrant]:
    grant = db.query(McpGrant).filter(
        McpGrant.access_hash == digest(access_token), McpGrant.access_expires > int(time.time()),
    ).first()
    return grant if grant and grant_user(db, grant) else None


@api.get("/connections")
def connections(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(McpGrant, McpClient).join(McpClient, McpClient.id == McpGrant.client_id).filter(
        McpGrant.user_id == user.id, McpGrant.session_version == user.session_version,
        McpGrant.refresh_expires > int(time.time()),
    ).order_by(McpGrant.id.desc()).all()
    return {"url": f"{base_url()}/mcp", "items": [
        {"id": grant.id, "name": client.name, "can_write": bool(grant.can_write), "last_used": grant.last_used}
        for grant, client in rows
    ]}


@api.delete("/connections/{grant_id}")
def disconnect(grant_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    removed = db.query(McpGrant).filter(McpGrant.id == grant_id, McpGrant.user_id == user.id).delete()
    db.commit()
    if not removed:
        raise HTTPException(404, "Koneksi tidak ditemukan.")
    return {"ok": True}
