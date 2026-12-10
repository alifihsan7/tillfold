from datetime import date, timedelta

from app.models.account import Account
from app.models.paycheck import PaycheckConfig
from app.models.transaction import Transaction
from app.services.spend_forecast import capped, forecast
from test_account_financial_roles import client, db_session, setup_db, test_user  # noqa: F401


def test_one_big_day_is_not_repeated_for_every_day_left():
    current = [40000, 1_000_000, 50000, 45000, 55000]
    result = forecast(current, [], 14)
    naive = sum(current) / len(current) * 14
    assert result.expected < naive * 0.6
    assert result.low <= result.expected <= result.high


def test_history_steadies_an_early_guess():
    history = [50000] * 30
    calm = forecast([200000], history, 14)
    alone = forecast([200000], [], 14)
    assert calm.expected < alone.expected
    assert forecast([0], history, 14).expected > 0


def test_no_forecast_once_the_cycle_is_over():
    assert forecast([10000] * 14, [], 14) is None
    assert forecast([], [], 14) is None


def test_capped_leaves_short_series_alone():
    assert capped([1, 2, 900]) == [1, 2, 900]


def test_summary_reports_a_projection_with_a_range(client, db_session, test_user):
    today = date.today()
    db_session.add(Account(user_id=test_user.id, name="Belanja", type="operasional", initial_balance=0))
    db_session.add(PaycheckConfig(user_id=test_user.id, pocket_account="Belanja", cycle_days=30, cycle_start_date=today))
    db_session.add(Transaction(user_id=test_user.id, type="income", account="Belanja", amount=3_000_000,
                               category="Gaji", description="Gaji", date=today - timedelta(days=40)))
    for back in range(1, 40):
        db_session.add(Transaction(user_id=test_user.id, type="expense", account="Belanja", amount=50000,
                                   category="Makan", description="Makan", date=today - timedelta(days=back)))
    db_session.add(Transaction(user_id=test_user.id, type="expense", account="Belanja", amount=900000,
                               category="Belanja", description="Sepatu", date=today))
    db_session.commit()

    safe = client.get("/api/v1/analytics/summary?period_type=cycle").json()["safe_to_spend"]
    if safe["days_remaining"] <= 0:
        assert safe["projected_spent"] is None
        return
    assert safe["projected_low"] <= safe["projected_spent"] <= safe["projected_high"]
    elapsed = sum(1 for day in safe["burn_chart"] if day["date"] <= str(today))
    naive = safe["pocket_spent"] / elapsed * len(safe["burn_chart"])
    assert safe["projected_spent"] < naive
