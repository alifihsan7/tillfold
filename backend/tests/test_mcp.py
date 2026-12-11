"""AI access over MCP: sign-in, permissions, revocation, and the tools themselves."""
import base64
import hashlib
import json
from datetime import date
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import main
from app.core.config import settings
from app.core.security import create_access_token
from app.db.session import Base, get_db
from app.mcp import oauth, server
from app.mcp.tools import TOOLS
from app.models.account import Account
from app.models.mcp import McpGrant
from app.models.transaction import Transaction
from app.models.user import User

CALLBACK = "https://claude.ai/api/mcp/auth_callback"
VERIFIER = "v" * 50
CHALLENGE = base64.urlsafe_b64encode(hashlib.sha256(VERIFIER.encode()).digest()).rstrip(b"=").decode()


@pytest.fixture
def world(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(settings, "APP_BASE_URL", "https://tillfold.test")
    for limiter in (oauth.register_limiter, oauth.token_limiter, server.call_limiter):
        limiter.requests.clear()

    def session():
        with Session(engine) as db:
            yield db
    main.app.dependency_overrides[get_db] = session
    with Session(engine, expire_on_commit=False) as db:
        users = [User(username=name, full_name=name, hashed_password="x", is_active=True) for name in ("owner", "other")]
        db.add_all(users)
        db.flush()
        for user in users:
            db.add(Account(user_id=user.id, name="BCA", type="operasional", initial_balance=0))
        db.commit()
        # No lifespan: the background loops are not under test.
        yield TestClient(main.app, raise_server_exceptions=False, follow_redirects=False), db, users
    main.app.dependency_overrides.pop(get_db)
    engine.dispose()


def login(user):
    return {"Authorization": f"Bearer {create_access_token(user.id, session_version=user.session_version)}"}


def register(client, uri=CALLBACK):
    return client.post("/oauth/register", json={"client_name": "Claude", "redirect_uris": [uri]})


def ticket(client, client_id, **extra):
    params = {"response_type": "code", "client_id": client_id, "redirect_uri": CALLBACK, "state": "s1",
              "code_challenge": CHALLENGE, "code_challenge_method": "S256", "resource": "https://tillfold.test/mcp", **extra}
    return client.get("/oauth/authorize", params=params)


def connect(client, user, access="write", **extra):
    client_id = register(client).json()["client_id"]
    request = parse_qs(urlsplit(ticket(client, client_id, **extra).headers["location"]).query)["request"][0]
    approved = client.post("/api/v1/ai/approve", json={"request": request, "access": access}, headers=login(user)).json()
    code = parse_qs(urlsplit(approved["redirect"]).query)["code"][0]
    form = {"grant_type": "authorization_code", "client_id": client_id, "code": code, "redirect_uri": CALLBACK, "code_verifier": VERIFIER}
    return client_id, form, client.post("/oauth/token", data=form)


def rpc(client, token, method, params=None):
    return client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}},
                       headers={"Authorization": f"Bearer {token}"})


def call(client, token, name, /, **arguments):
    result = rpc(client, token, "tools/call", {"name": name, "arguments": arguments}).json()["result"]
    return result["content"][0]["text"], result["isError"]


def test_discovery_points_to_sign_in(world):
    client, _, _ = world
    denied = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"})
    assert denied.status_code == 401
    assert "https://tillfold.test/.well-known/oauth-protected-resource/mcp" in denied.headers["www-authenticate"]
    assert client.get("/.well-known/oauth-protected-resource/mcp").json()["resource"] == "https://tillfold.test/mcp"
    assert client.get("/.well-known/oauth-authorization-server").json()["code_challenge_methods_supported"] == ["S256"]
    assert client.get("/.well-known/openid-configuration").status_code == 404
    assert client.get("/mcp").status_code == 405


def test_full_sign_in_then_tools(world):
    client, _, (owner, _) = world
    _, _, response = connect(client, owner)
    token = response.json()["access_token"]
    started = rpc(client, token, "initialize", {"protocolVersion": "2025-06-18"}).json()["result"]
    assert started["protocolVersion"] == "2025-06-18"
    tools = rpc(client, token, "tools/list").json()["result"]["tools"]
    assert len(tools) == len(TOOLS) == len({tool["name"] for tool in tools})
    assert all(tool["inputSchema"]["type"] == "object" and "$ref" not in json.dumps(tool) for tool in tools)
    note = client.post("/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"}, headers={"Authorization": f"Bearer {token}"})
    assert note.status_code == 202


def test_every_read_tool_answers(world):
    client, db, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    account = db.query(Account).filter_by(user_id=owner.id).one()
    call(client, token, "tambah_tagihan", name="Wifi", amount=100000, account="BCA")
    for tool in TOOLS:
        if not tool.writes:
            arguments = {"sub_id": 1} if "sub_id" in tool.path else {"account_id": account.id} if "account_id" in tool.path else {}
            text, failed = call(client, token, tool.name, **arguments)
            assert not failed, (tool.name, text)


def test_record_edit_and_delete_a_transaction(world):
    client, db, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    entry = dict(type="expense", amount=18000, account="BCA", category="Makan", description="Kopi susu")
    text, failed = call(client, token, "catat_transaksi", **entry)
    assert not failed
    tx_id = json.loads(text)["id"]
    text, failed = call(client, token, "catat_transaksi", **entry)
    assert failed and "possible_duplicate" in text
    assert not call(client, token, "catat_transaksi", **entry, check_duplicate=False)[1]
    assert json.loads(call(client, token, "ubah_transaksi", tx_id=tx_id, amount=20000)[0])["amount"] == 20000
    assert json.loads(call(client, token, "cari_transaksi", search="kopi")[0])["expense"] == 38000
    assert not call(client, token, "hapus_transaksi", tx_id=tx_id)[1]
    assert db.query(Transaction).count() == 1


def test_repeated_paycheck_is_recorded_once(world):
    client, db, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    for _ in range(2):
        assert not call(client, token, "catat_gaji", total_amount=5_000_000, account="BCA", date="2026-12-01")[1]
    assert db.query(Transaction).filter_by(type="income").count() == 1


def test_bad_arguments_are_explained(world):
    client, _, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    assert call(client, token, "catat_transaksi", nominal=5)[1]
    assert call(client, token, "hapus_transaksi", tx_id="1/../../auth/me")[1]
    assert call(client, token, "hapus_transaksi", tx_id=True)[1]
    assert rpc(client, token, "tools/call", {"name": "hapus_akun", "arguments": {}}).json()["error"]["code"] == -32602


def test_read_only_connection_cannot_write(world):
    client, db, (owner, _) = world
    body = connect(client, owner, access="read")[2].json()
    assert body["scope"] == "read"
    names = {tool["name"] for tool in rpc(client, body["access_token"], "tools/list").json()["result"]["tools"]}
    assert "cari_transaksi" in names and "catat_transaksi" not in names
    assert call(client, body["access_token"], "tambah_kategori", name="Baru")[1]
    # An app that only asked to read cannot be upgraded by the consent call.
    assert connect(client, owner, access="write", scope="read")[2].json()["scope"] == "read"


def test_connections_stay_within_their_owner(world):
    client, db, (owner, other) = world
    db.add(Transaction(user_id=other.id, type="expense", amount=5, account="BCA", category="X", description="milik orang lain", raw_text="", date=date(2026, 12, 1)))
    db.commit()
    foreign = db.query(Transaction).one().id
    token = connect(client, owner)[2].json()["access_token"]
    assert json.loads(call(client, token, "cari_transaksi")[0])["total"] == 0
    assert call(client, token, "hapus_transaksi", tx_id=foreign)[1]
    grant = client.get("/api/v1/ai/connections", headers=login(owner)).json()["items"][0]
    assert client.get("/api/v1/ai/connections", headers=login(other)).json()["items"] == []
    assert client.delete(f"/api/v1/ai/connections/{grant['id']}", headers=login(other)).status_code == 404


def test_disconnect_and_password_change_end_access(world):
    client, db, (owner, _) = world
    body = connect(client, owner)[2].json()
    grant = client.get("/api/v1/ai/connections", headers=login(owner)).json()["items"][0]
    assert client.delete(f"/api/v1/ai/connections/{grant['id']}", headers=login(owner)).status_code == 200
    assert rpc(client, body["access_token"], "ping").status_code == 401

    client_id, _, response = connect(client, owner)
    body = response.json()
    owner.session_version += 1
    db.commit()
    assert rpc(client, body["access_token"], "ping").status_code == 401
    refresh = {"grant_type": "refresh_token", "client_id": client_id, "refresh_token": body["refresh_token"]}
    assert client.post("/oauth/token", data=refresh).json()["error"] == "invalid_grant"


def test_codes_and_refresh_tokens_work_once(world):
    client, _, (owner, _) = world
    client_id, form, response = connect(client, owner)
    assert client.post("/oauth/token", data=form).json()["error"] == "invalid_grant"
    refresh = {"grant_type": "refresh_token", "client_id": client_id, "refresh_token": response.json()["refresh_token"]}
    assert client.post("/oauth/token", data={**refresh, "client_id": "other"}).status_code == 400
    renewed = client.post("/oauth/token", data=refresh)
    assert renewed.status_code == 200
    assert client.post("/oauth/token", data=refresh).status_code == 400
    assert rpc(client, renewed.json()["access_token"], "ping").status_code == 200
    assert rpc(client, response.json()["access_token"], "ping").status_code == 401


def test_wrong_verifier_is_refused(world):
    client, _, (owner, _) = world
    client_id = register(client).json()["client_id"]
    request = parse_qs(urlsplit(ticket(client, client_id).headers["location"]).query)["request"][0]
    approved = client.post("/api/v1/ai/approve", json={"request": request, "access": "write"}, headers=login(owner)).json()
    code = parse_qs(urlsplit(approved["redirect"]).query)["code"][0]
    form = {"grant_type": "authorization_code", "client_id": client_id, "code": code, "redirect_uri": CALLBACK, "code_verifier": "x" * 50}
    assert client.post("/oauth/token", data=form).json()["error"] == "invalid_grant"


def test_expired_token_is_refused(world):
    client, db, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    db.query(McpGrant).update({"access_expires": 1})
    db.commit()
    assert rpc(client, token, "ping").status_code == 401


def test_keys_do_not_cross_between_mcp_and_app(world):
    client, _, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
    assert client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers=login(owner)).status_code == 401
    client_id = register(client).json()["client_id"]
    request = parse_qs(urlsplit(ticket(client, client_id).headers["location"]).query)["request"][0]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {request}"}).status_code == 401
    assert client.post("/api/v1/ai/approve", json={"request": request, "access": "write"}).status_code == 401


@pytest.mark.parametrize("uri", ["http://evil.test/cb", "javascript:alert(1)", "https://user@evil.test/", "https://a.test/#x", "data:text/html,x", "https://"])
def test_unsafe_redirects_are_refused(world, uri):
    assert register(world[0], uri).status_code == 400


def test_redirect_must_match_registration(world):
    client = world[0]
    client_id = register(client).json()["client_id"]
    assert ticket(client, client_id, redirect_uri="https://evil.test/cb").status_code == 400
    local = register(client, "http://localhost:1234/callback").json()["client_id"]
    assert ticket(client, local, redirect_uri="http://localhost:9999/callback").status_code == 302
    assert ticket(client, local, redirect_uri="http://localhost:9999/other").status_code == 400
    assert "error=invalid_request" in ticket(client, client_id, code_challenge_method="plain").headers["location"]


def test_foreign_origin_is_refused(world):
    client, _, (owner, _) = world
    token = connect(client, owner)[2].json()["access_token"]
    response = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"},
                           headers={"Authorization": f"Bearer {token}", "Origin": "https://evil.test"})
    assert response.status_code == 403


def test_consent_page_cannot_be_framed(world):
    assert "frame-ancestors 'none'" in world[0].get("/hubungkan").headers["content-security-policy"]
    assert "telegram.org" in world[0].get("/dashboard").headers["content-security-policy"]
