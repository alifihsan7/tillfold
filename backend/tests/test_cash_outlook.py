from datetime import date

from app.services.cash_outlook import Bill, account_outlook, leftover_to_save

TODAY, END = date(2026, 12, 10), date(2026, 12, 19)


def test_a_bill_that_outruns_the_balance_is_flagged_on_its_due_day():
    result = account_outlook("Jago", 100_000, TODAY, END, 0, 0, [Bill("Kuota", 150_000, date(2026, 12, 15))])
    assert (result.status, result.short_on, result.end_expected) == ("short", date(2026, 12, 15), -50_000)


def test_tight_when_only_the_costly_spending_path_runs_out():
    result = account_outlook("Mandiri", 500_000, TODAY, END, 400_000, 600_000, [])
    assert result.status == "tight" and result.short_on is not None and result.end_expected == 100_000


def test_bills_after_payday_are_ignored():
    result = account_outlook("Jago", 10_000, TODAY, END, 0, 0, [Bill("VPS", 71_000, date(2026, 12, 20))])
    assert result.status == "ok" and result.bills == []


def test_leftover_counts_the_costly_case_and_only_near_cycle_end():
    spending = account_outlook("Mandiri", 300_000, date(2026, 12, 17), END, 60_000, 90_000, [])
    assert leftover_to_save(750_000, 600_000, 3, spending) == 150_000
    assert leftover_to_save(750_000, 600_000, 4, spending) == 0
    assert leftover_to_save(750_000, 730_000, 3, spending) == 0


def test_money_locked_by_the_bank_cannot_cover_a_bill():
    bills = [Bill("Kuota", 80_000, date(2026, 12, 15))]
    assert account_outlook("BCA", 100_000, TODAY, END, 0, 0, bills).status == "ok"
    result = account_outlook("BCA", 100_000, TODAY, END, 0, 0, bills, minimum=50_000)
    assert (result.status, result.short_on, result.end_expected, result.balance) == ("short", date(2026, 12, 15), -30_000, 100_000)


def test_locked_money_is_not_offered_as_savings():
    spending = account_outlook("BCA", 300_000, date(2026, 12, 17), END, 60_000, 90_000, [], minimum=150_000)
    assert leftover_to_save(750_000, 500_000, 3, spending) == 60_000
