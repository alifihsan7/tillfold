from datetime import date, timedelta

from app.services.budget_suggestion import ClosedCycle, distinct_cycles, suggest_budget


def cycle(start, budget, spent, days=14):
    return ClosedCycle(start, start + timedelta(days=days - 1), budget, spent)


def test_suggests_the_rounded_typical_spend_and_counts_overruns():
    cycles = [cycle(date(2026, 10, 11), 949_000, 872_000), cycle(date(2026, 10, 25), 919_000, 1_008_000),
              cycle(date(2026, 11, 8), 825_000, 765_000), cycle(date(2026, 11, 22), 766_000, 785_000)]
    result = suggest_budget(cycles, 750_000)
    assert (result.amount, result.cycles, result.over_budget) == (850_000, 4, 2)


def test_stays_quiet_when_the_plan_already_fits_or_history_is_short():
    fits = [cycle(date(2026, 10, 1) + timedelta(days=14 * i), 800_000, 790_000) for i in range(4)]
    assert suggest_budget(fits, 800_000) is None
    assert suggest_budget(fits[:2], 500_000) is None


def test_can_suggest_less_when_spending_is_well_under_budget():
    low = [cycle(date(2026, 10, 1) + timedelta(days=14 * i), 1_500_000, 600_000) for i in range(3)]
    assert suggest_budget(low, 1_500_000).amount == 600_000


def test_overlapping_cycles_count_once():
    cycles = [cycle(date(2026, 11, 8), 1, 1), cycle(date(2026, 11, 9), 1, 1), cycle(date(2026, 11, 23), 1, 1)]
    assert [item.start.day for item in distinct_cycles(cycles)] == [23, 9]
