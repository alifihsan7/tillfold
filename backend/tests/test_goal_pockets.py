import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.api.v1.endpoints import goals
from app.db.pocket_link_schema import ensure_goal_pocket_schema
from app.db.session import Base, get_db
from app.models.account import Account
from app.models.goal import Goal
from app.models.pocket import Pocket
from app.models.user import User
from app.services.backup import export_backup, restore_backup, validate_backup
from app.services.internal_loans import get_pocket_balance


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add_all([User(id=i, username=f"user_{i}", full_name=f"User {i}", hashed_password="unused", is_active=True) for i in (1, 2, 3)])
        db.add_all([
            Account(id=1, user_id=1, name="Bank A", type="tabungan", initial_balance=0),
            Account(id=2, user_id=2, name="Bank A", type="tabungan", initial_balance=0),
        ])
        db.add_all([
            Pocket(id=1, user_id=1, account_id=1, name="Liburan", slug="liburan", role="tabungan",
                   target_amount=0, allocation_amount=100_000),
            Pocket(id=2, user_id=1, account_id=1, name="Lama", slug="lama", target_amount=0, is_active=False),
            Pocket(id=3, user_id=2, account_id=2, name="Milik lain", slug="lain", target_amount=0),
        ])
        db.commit()
        app = FastAPI()
        app.include_router(goals.router, prefix="/goals")
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: db.get(User, 1)
        with TestClient(app) as test_client:
            yield test_client, db
    engine.dispose()


def create(api, **fields):
    return api.post("/goals", json={"name": "Liburan", "target_amount": 1_000_000, **fields})


def test_goal_tracks_pocket_balance_and_allocation(client):
    api, db = client
    response = create(api, pocket_id=1)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["pocket_id"] == 1 and body["pocket_name"] == "Liburan" and body["linked_account"] is None
    balance = get_pocket_balance(db, 1, db.get(Pocket, 1))
    assert body["current_amount"] == balance
    assert body["estimated_cycles"] == -(-(1_000_000 - balance) // 100_000)


@pytest.mark.parametrize("pocket_id", [2, 3, 99])
def test_rejects_inactive_or_foreign_pocket(client, pocket_id):
    api, db = client
    assert create(api, pocket_id=pocket_id).status_code == 404
    assert db.query(Goal).count() == 0


def test_pocket_and_account_together_is_rejected(client):
    api, _ = client
    assert create(api, pocket_id=1, linked_account="Bank A").status_code == 422


def test_switching_source_clears_the_other(client):
    api, _ = client
    goal_id = create(api, pocket_id=1).json()["id"]
    moved = api.put(f"/goals/{goal_id}", json={"linked_account": "Bank A"}).json()
    assert moved["linked_account"] == "Bank A" and moved["pocket_id"] is None
    back = api.put(f"/goals/{goal_id}", json={"pocket_id": 1}).json()
    assert back["pocket_id"] == 1 and back["linked_account"] is None
    assert api.put(f"/goals/{goal_id}", json={"notes": "x"}).json()["pocket_id"] == 1
    assert api.put(f"/goals/{goal_id}", json={"pocket_id": None}).json()["pocket_id"] is None


def test_inactive_pocket_falls_back_to_manual_amount(client):
    api, db = client
    goal_id = create(api, pocket_id=1, manual_current_amount=250_000).json()["id"]
    db.get(Pocket, 1).is_active = False
    db.commit()
    body = next(item for item in api.get("/goals").json() if item["id"] == goal_id)
    assert body["pocket_id"] is None and body["current_amount"] == 250_000


def test_backup_round_trip_keeps_goal_pocket(client):
    api, db = client
    create(api, pocket_id=1)
    payload = export_backup(db, 1)
    assert payload["version"] == 13
    restore_backup(db, db.get(User, 3), validate_backup(payload))
    db.commit()
    restored = db.query(Goal).filter(Goal.user_id == 3).one()
    pocket = db.get(Pocket, restored.pocket_id)
    assert pocket.user_id == 3 and pocket.name == "Liburan"


def test_older_backup_without_goal_pocket_still_restores(client):
    api, db = client
    create(api, pocket_id=1)
    payload = export_backup(db, 1)
    payload["version"] = 10
    for row in payload["data"]["goals"]:
        row.pop("pocket_id")
    restore_backup(db, db.get(User, 3), validate_backup(payload))
    db.commit()
    assert db.query(Goal).filter(Goal.user_id == 3).one().pocket_id is None


def test_schema_upgrade_adds_column():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE pockets (id INTEGER PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE financial_goals (id INTEGER PRIMARY KEY, name VARCHAR(100))"))
    ensure_goal_pocket_schema(engine)
    ensure_goal_pocket_schema(engine)
    assert "pocket_id" in {column["name"] for column in inspect(engine).get_columns("financial_goals")}
