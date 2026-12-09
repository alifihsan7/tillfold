from datetime import date, timedelta
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user, get_strict_current_user
from app.api.v1.endpoints import accounts, analytics, backup, transactions
from app.db.session import Base, get_db
from app.models.account import Account
from app.models.fund_holding import FundHolding
from app.models.transaction import Transaction
from app.models.user import User
from app.services import fund_value
from app.services.fund_value import sync_all, sync_holding


@pytest.fixture
def fund(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    day = date(2026, 12, 9)
    monkeypatch.setattr(fund_value, "today", lambda: day)
    monkeypatch.setattr(accounts, "fund_today", lambda: day)
    with Session(engine) as db:
        user = User(id=1, username="fund", full_name="Test", hashed_password="unused", is_active=True)
        db.add_all([user, User(id=2, username="other", full_name="Other", hashed_password="unused", is_active=True)])
        db.flush()
        db.add_all([Account(id=1, user_id=1, name="Bibit", type="investasi", initial_balance=0),
                    Account(id=2, user_id=2, name="Other", type="investasi", initial_balance=0)])
        db.add(Transaction(user_id=1, type="transfer_in", amount=1_000_000, account="Bibit", category="Transfer",
                           description="Top up", date=day - timedelta(days=30)))
        db.commit()
        app = FastAPI()
        for path, router in [("accounts", accounts.router), ("analytics", analytics.router),
                             ("transactions", transactions.router), ("backup", backup.router)]:
            app.include_router(router, prefix="/" + path)
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_strict_current_user] = lambda: user
        with TestClient(app, raise_server_exceptions=False) as client:
            yield client, db, day
    engine.dispose()


def balance(client):
    return next(a for a in client.get("/accounts").json() if a["name"] == "Bibit")


def setup(client, day, **extra):
    body = {"name": "Majoris Pasar Uang Syariah Indonesia", "units": 700, "nav": 1500, "nav_date": day.isoformat(),
            "annual_yield": 4.6, **extra}
    return client.put("/accounts/1/fund", json=body)


def test_entering_units_sets_balance_to_units_times_nav(fund):
    client, db, day = fund
    response = setup(client, day)
    assert response.status_code == 200, response.text
    assert response.json()["value"] == 1_050_000
    account = balance(client)
    assert account["current_balance"] == 1_050_000
    assert account["fund"]["units"] == 700
    gain = db.query(Transaction).filter(Transaction.raw_text.like("fund-value:%")).one()
    assert (gain.type, gain.amount, gain.category) == ("adjustment_in", 50_000, "Nilai investasi")


def test_value_grows_daily_by_estimated_yield_in_one_row_per_month(fund):
    client, db, day = fund
    setup(client, day)
    holding = db.query(FundHolding).one()
    later = day + timedelta(days=30)
    sync_holding(db, holding, later)
    db.commit()
    expected = round(700 * 1500 * 1.046 ** (30 / 365))
    rows = db.query(Transaction).filter(Transaction.raw_text.like("fund-value:%")).all()
    assert len(rows) == 2  # December and the new month
    total = sum(t.amount if t.type.endswith("_in") else -t.amount for t in db.query(Transaction).filter_by(account="Bibit"))
    assert total == expected
    sync_holding(db, holding, later)
    db.commit()
    assert db.query(Transaction).filter(Transaction.raw_text.like("fund-value:%")).count() == 2


def test_deposits_after_the_update_buy_units_at_the_estimated_nav(fund):
    client, db, day = fund
    setup(client, day)
    db.add(Transaction(user_id=1, type="transfer_in", amount=300_000, account="Bibit", category="Transfer",
                       description="Top up", date=day))
    db.commit()
    sync_all(db)
    account = balance(client)
    assert account["fund"]["units"] == 900
    assert account["current_balance"] == 1_350_000


def test_new_nav_without_yield_derives_the_yield(fund):
    client, db, day = fund
    first = day - timedelta(days=73)
    setup(client, day, nav_date=first.isoformat())
    response = setup(client, day, nav=1510, annual_yield=None)
    assert response.status_code == 200, response.text
    assert response.json()["annual_yield"] == pytest.approx(((1510 / 1500) ** (365 / 73) - 1) * 100, abs=0.001)


def test_gain_is_not_income_and_reconcile_points_to_fund(fund):
    client, db, day = fund
    setup(client, day)
    snapshot = client.get("/accounts/1/reconciliation").json()
    response = client.post("/accounts/1/reconciliation", json={
        "request_key": str(uuid4()), "actual_balance": 2_000_000, "expected_balance": snapshot["balance"],
        "latest_transaction_id": snapshot["latest_transaction_id"], "note": "x"})
    assert response.status_code == 409
    gain = db.query(Transaction).filter(Transaction.raw_text.like("fund-value:%")).one()
    assert client.delete(f"/transactions/{gain.id}").status_code == 409


def test_fund_is_private_and_validated(fund):
    client, db, day = fund
    assert client.put("/accounts/2/fund", json={"name": "x", "units": 1, "nav": 1, "nav_date": day.isoformat(),
                                                 "annual_yield": 4}).status_code == 404
    assert setup(client, day, nav_date=(day + timedelta(days=1)).isoformat()).status_code == 400
    assert setup(client, day, annual_yield=None).status_code == 400
    assert setup(client, day, units=0).status_code == 422


def test_removing_fund_keeps_balance_history(fund):
    client, db, day = fund
    setup(client, day)
    assert client.delete("/accounts/1/fund").status_code == 204
    account = balance(client)
    assert account["fund"] is None
    assert account["current_balance"] == 1_050_000


def test_backup_carries_the_fund(fund):
    client, db, day = fund
    setup(client, day)
    exported = client.get("/backup/export").json()
    assert exported["version"] == 13
    holding = exported["data"]["fund_holdings"][0]
    assert holding["account_id"] == 1 and holding["units"] == 700
