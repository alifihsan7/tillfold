import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.api.v1.endpoints import categories, transactions
from app.db.pocket_link_schema import ensure_category_pocket_schema
from app.db.session import Base, get_db
from app.models.account import Account
from app.models.category import Category
from app.models.pocket import Pocket
from app.models.user import User
from app.services.backup import export_backup, restore_backup, validate_backup


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add_all([User(id=i, username=f"user_{i}", full_name=f"User {i}", hashed_password="unused", is_active=True) for i in (1, 2, 3)])
        db.add_all([
            Account(id=1, user_id=1, name="Bank A", type="operasional", initial_balance=0),
            Account(id=2, user_id=1, name="Bank B", type="tabungan", initial_balance=0),
            Account(id=3, user_id=2, name="Bank A", type="operasional", initial_balance=0),
        ])
        db.add_all([
            Pocket(id=1, user_id=1, account_id=1, name="Harian", slug="harian", target_amount=0),
            Pocket(id=2, user_id=1, account_id=1, name="Lama", slug="lama", target_amount=0, is_active=False),
            Pocket(id=3, user_id=2, account_id=3, name="Milik lain", slug="lain", target_amount=0),
        ])
        db.add_all([
            Category(id=1, user_id=1, name="Makan", type="expense"),
            Category(id=2, user_id=1, name="Gaji", type="income"),
        ])
        db.commit()
        app = FastAPI()
        app.include_router(categories.router, prefix="/categories")
        app.include_router(transactions.router, prefix="/transactions")
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: db.get(User, 1)
        with TestClient(app) as test_client:
            yield test_client, db
    engine.dispose()


def expense(client, account, category="makan"):
    response = client.post("/transactions/", json={
        "type": "expense", "amount": 25000, "account": account, "category": category, "description": "Nasi",
    })
    assert response.status_code == 200, response.text
    return response.json()


def test_link_routes_new_expenses_on_the_pocket_account(client):
    api, _ = client
    linked = api.put("/categories/1", json={"pocket_id": 1})
    assert linked.status_code == 200 and linked.json()["pocket_id"] == 1
    assert expense(api, "Bank A")["pocket_id"] == 1
    assert expense(api, "Bank B")["pocket_id"] is None


def test_unrelated_update_keeps_link_and_null_clears_it(client):
    api, _ = client
    api.put("/categories/1", json={"pocket_id": 1})
    assert api.put("/categories/1", json={"color": "teal"}).json()["pocket_id"] == 1
    assert api.put("/categories/1", json={"pocket_id": None}).json()["pocket_id"] is None
    assert expense(api, "Bank A")["pocket_id"] is None


@pytest.mark.parametrize("category_id, pocket_id, status", [(1, 2, 404), (1, 3, 404), (1, 99, 404), (2, 1, 400)])
def test_rejects_invalid_links(client, category_id, pocket_id, status):
    api, db = client
    assert api.put(f"/categories/{category_id}", json={"pocket_id": pocket_id}).status_code == status
    assert db.get(Category, category_id).pocket_id is None


def test_switching_to_income_drops_link(client):
    api, _ = client
    api.put("/categories/1", json={"pocket_id": 1})
    assert api.put("/categories/1", json={"type": "income"}).json()["pocket_id"] is None


def test_backup_round_trip_keeps_link(client):
    api, db = client
    api.put("/categories/1", json={"pocket_id": 1})
    payload = export_backup(db, 1)
    assert payload["version"] == 11
    restore_backup(db, db.get(User, 3), validate_backup(payload))
    db.commit()
    restored = db.query(Category).filter(Category.user_id == 3, Category.name == "Makan").one()
    pocket = db.get(Pocket, restored.pocket_id)
    assert pocket.user_id == 3 and pocket.name == "Harian"


def test_older_backup_without_link_still_restores(client):
    _, db = client
    payload = export_backup(db, 1)
    payload["version"] = 9
    for row in payload["data"]["categories"]:
        row.pop("pocket_id")
    restore_backup(db, db.get(User, 3), validate_backup(payload))
    db.commit()
    assert db.query(Category).filter(Category.user_id == 3, Category.pocket_id.isnot(None)).count() == 0


def test_schema_upgrade_adds_column():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE pockets (id INTEGER PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE categories (id INTEGER PRIMARY KEY, name VARCHAR(50))"))
    ensure_category_pocket_schema(engine)
    ensure_category_pocket_schema(engine)
    assert "pocket_id" in {column["name"] for column in inspect(engine).get_columns("categories")}
