from datetime import date, datetime, timedelta

from app.api.v1.endpoints.goals import WIB, compute_goal_metrics
from app.models.goal import Goal
from app.models.transaction import Transaction
from app.services.goal_pace import balance_pace
from test_goal_deadline import db  # noqa: F401

TODAY = date(2026, 12, 10)


def test_steady_deposits_give_a_finish_date():
    changes = {date(2026, 9, 1): 2_000_000, **{date(2026, 9, 1) + timedelta(days=14 * i): 200_000 for i in range(1, 7)}}
    pace = balance_pace(changes, 1_000_000, TODAY)
    assert pace.days == 90 and 390_000 < pace.per_month < 410_000
    assert date(2027, 2, 1) < pace.finish_date < date(2027, 4, 1)


def test_opening_balance_is_not_counted_as_a_deposit():
    pace = balance_pace({date(2026, 10, 1): 5_000_000, date(2026, 11, 1): 100_000}, 1_000_000, TODAY)
    assert pace.per_month < 100_000


def test_shrinking_balance_has_no_finish_date_and_short_history_no_pace():
    pace = balance_pace({date(2026, 9, 1): 900_000, date(2026, 10, 1): -500_000}, 2_000_000, TODAY)
    assert pace.per_month < 0 and pace.finish_date is None
    assert balance_pace({date(2026, 11, 25): 100_000}, 1_000_000, TODAY) is None


def test_goal_metrics_include_the_real_pace(db):
    today = datetime.now(WIB).date()
    db.add(Transaction(user_id=1, type="income", amount=1_000_000, account="BCA", category="Saldo awal",
                       description="Saldo awal", date=today - timedelta(days=60)))
    for back in (45, 31, 17, 3):
        db.add(Transaction(user_id=1, type="income", amount=150_000, account="BCA", category="Tabungan",
                           description="Setor", date=today - timedelta(days=back)))
    db.commit()
    m = compute_goal_metrics(Goal(id=1, user_id=1, name="Uji", target_amount=3_000_000, linked_account="BCA"), 1, db)
    assert m["pace_days"] == 59 and m["pace_per_month"] > 250_000
    assert m["pace_finish_date"] > today
