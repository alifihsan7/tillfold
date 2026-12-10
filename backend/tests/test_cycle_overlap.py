from datetime import date

from app.services.paycheck_cycles import inside_recorded_cycle

RECORDED = {date(2026, 11, 8): date(2026, 11, 21), date(2026, 11, 22): date(2026, 12, 5)}


def test_extra_income_inside_a_recorded_cycle_does_not_open_another():
    assert inside_recorded_cycle(date(2026, 11, 9), RECORDED)
    assert inside_recorded_cycle(date(2026, 11, 21), RECORDED)


def test_recorded_starts_and_days_outside_still_count():
    assert not inside_recorded_cycle(date(2026, 11, 8), RECORDED)
    assert not inside_recorded_cycle(date(2026, 12, 6), RECORDED)
    assert not inside_recorded_cycle(date(2026, 11, 1), RECORDED)
