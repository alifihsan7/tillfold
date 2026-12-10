from datetime import date

from app.models.transaction import Transaction
from app.services.recurring import find_recurring, series_key
from test_bill_payments import bills  # noqa: F401

TODAY = date(2026, 12, 10)


def row(day, amount, description="Netflix (Struk JAGO)", account="Bank", category="Hiburan"):
    return (day, amount, description, account, category)


def test_monthly_steady_expense_is_suggested():
    rows = [row(date(2026, 9, 5), 54000), row(date(2026, 10, 5), 54000), row(date(2026, 11, 4), 55000)]
    [found] = find_recurring(rows, [], TODAY)
    assert (found.name, found.amount, found.billing_day, found.times) == ("Netflix", 54000, 4, 3)
    assert str(found.next_date) == "2026-12-04"


def test_frequent_or_uneven_or_stopped_series_are_skipped():
    weekly = [row(date(2026, 11, d), 22000, "Galon") for d in (1, 8, 15, 22)]
    uneven = [row(date(2026, 10, 3), 10000, "MyTelkomsel"), row(date(2026, 11, 6), 20000, "MyTelkomsel")]
    stopped = [row(date(2026, 7, 1), 99000, "Gym"), row(date(2026, 8, 1), 99000, "Gym")]
    assert find_recurring(weekly + uneven + stopped, [], TODAY) == []


def test_existing_bill_is_not_suggested_again():
    rows = [row(date(2026, 10, 5), 54000), row(date(2026, 11, 5), 54000)]
    assert find_recurring(rows, ["Netflix"], TODAY) == []


def test_series_key_ignores_receipt_tags_and_numbers():
    assert series_key("PT Indosat Tbk (Struk MANDIRI) INV 2026") == series_key("PT Indosat Tbk inv 2025")


def test_endpoint_lists_suggestions_but_not_paid_bills(bills):
    client, db, _, _ = bills
    for day in (date(2026, 9, 3), date(2026, 10, 3), date(2026, 11, 2)):
        db.add(Transaction(user_id=1, type="expense", amount=75000, account="Bank", category="Hosting",
                           description="VPS Murah", date=day))
        db.add(Transaction(user_id=1, type="expense", amount=50000, account="Bank", category="Tagihan",
                           description="Internet rumah", date=day))
    db.commit()
    items = client.get("/subscriptions/suggestions").json()["items"]
    assert [item["name"] for item in items] == ["VPS Murah"]
    assert items[0]["amount"] == 75000 and items[0]["account"] == "Bank"
