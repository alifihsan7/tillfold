"""Estimates when a goal is reached from how its balance actually moved, not from the plan."""
from dataclasses import dataclass
from datetime import date, timedelta

WINDOW_DAYS = 90
MIN_DAYS = 28
DAYS_PER_MONTH = 30.417
# Past this the date says nothing useful, so the pace is shown without one.
MAX_YEARS = 20


@dataclass
class Pace:
    per_month: int
    days: int
    finish_date: date | None


def balance_pace(daily_changes: dict[date, int], remaining: int, today: date) -> Pace | None:
    """daily_changes: net amount added to the goal per day, over the goal's whole history."""
    if not daily_changes:
        return None
    # The first day usually carries the opening balance, which is not a deposit.
    start = max(min(daily_changes) + timedelta(days=1), today - timedelta(days=WINDOW_DAYS))
    days = (today - start).days
    if days < MIN_DAYS:
        return None
    added = sum(amount for day, amount in daily_changes.items() if start <= day <= today)
    slope = added / days
    finish = None
    if remaining > 0 and slope > 0 and remaining / slope <= MAX_YEARS * 365:
        finish = today + timedelta(days=round(remaining / slope))
    return Pace(per_month=round(slope * DAYS_PER_MONTH), days=days, finish_date=finish)
