from datetime import date

from app.models.transaction import Transaction
from app.services.usual_entry import usual_entry
from test_ledger_workflow import ledger  # noqa: F401


def add(db, rows):
    for day, (description, amount, account) in enumerate(rows, start=1):
        db.add(Transaction(user_id=1, type="expense", amount=amount, account=account, category="Makan",
                           description=description, date=date(2026, 11, day)))
    db.commit()


def test_most_common_amount_and_account_win(ledger):
    _, db = ledger
    add(db, [("Warteg", 15000, "Bank"), ("Warteg", 18000, "Cash"), ("Warteg", 15000, "Bank"), ("warteg", 15000, "Bank")])
    assert usual_entry(db, 1, "expense", "warteg") == {"amount": 15000, "account": "Bank", "times": 4}


def test_drifting_price_is_rounded(ledger):
    _, db = ledger
    add(db, [("Galon", 21500, "Bank"), ("Galon", 22300, "Bank"), ("Galon", 21800, "Bank")])
    assert usual_entry(db, 1, "expense", "galon")["amount"] == 22000


def test_short_name_borrows_the_longer_one_with_receipt_tags(ledger):
    _, db = ledger
    add(db, [("Laundry", 30000, "Bank"), ("LAUNDRY QR (Struk BANK)", 26000, "Bank"), ("Laundry QR", 26000, "Bank")])
    assert usual_entry(db, 1, "expense", "laundry") == {"amount": 26000, "account": "Bank", "times": 3}


def test_uneven_prices_give_no_amount_and_one_record_gives_nothing(ledger):
    _, db = ledger
    add(db, [("Shopee", 592000, "Bank"), ("Shopee", 18000, "Bank"), ("Shopee", 87000, "Bank"), ("Bakso", 20000, "Bank")])
    assert usual_entry(db, 1, "expense", "shopee")["amount"] is None
    assert usual_entry(db, 1, "expense", "bakso") is None


def test_suggest_endpoint_combines_category_amount_and_account(ledger):
    client, db = ledger
    add(db, [("Warteg", 15000, "Cash"), ("Warteg", 15000, "Cash")])
    body = client.post("/transactions/suggest", json={"description": "warteg", "type": "expense"}).json()
    assert (body["amount"], body["account"], body["times"]) == (15000, "Cash", 2)
