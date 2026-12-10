from datetime import datetime, timedelta, timezone

from app.models.transaction import Transaction
from test_ledger_workflow import ledger  # noqa: F401

BODY = {"type": "expense", "amount": 17000, "account": "Bank", "category": "Makan", "description": "Warteg"}


def test_second_same_purchase_asks_first_when_checked(ledger):
    client, db = ledger
    assert client.post("/transactions?check_duplicate=true", json=BODY).status_code == 200
    twin = client.post("/transactions?check_duplicate=true", json={**BODY, "description": "warteg", "account": "Cash"})
    assert twin.status_code == 409
    detail = twin.json()["detail"]
    assert detail["code"] == "possible_duplicate" and "Rp 17.000" in detail["message"]
    assert client.post("/transactions", json=BODY).status_code == 200
    assert db.query(Transaction).filter(Transaction.description.ilike("warteg")).count() == 2


def test_different_amount_or_old_record_is_not_a_duplicate(ledger):
    client, db = ledger
    client.post("/transactions", json=BODY)
    assert client.post("/transactions?check_duplicate=true", json={**BODY, "amount": 18000}).status_code == 200
    old = db.query(Transaction).filter(Transaction.amount == 18000).one()
    # SQLite keeps no time zone, so the stored time is UTC like the server default.
    old.created_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=4)
    db.commit()
    assert client.post("/transactions?check_duplicate=true", json={**BODY, "amount": 18000}).status_code == 200
