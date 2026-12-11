"""Walks each account's balance forward to the next payday and finds what can be set aside."""
from dataclasses import dataclass, field
from datetime import date, timedelta

SAVE_ROUND = 10_000
MIN_SAVE = 50_000
SAVE_WINDOW_DAYS = 3


@dataclass
class Bill:
    name: str
    amount: int
    due: date


@dataclass
class Outlook:
    account: str
    balance: int
    spend_expected: int
    spend_high: int
    bills: list[Bill] = field(default_factory=list)
    end_expected: int = 0
    end_worst: int = 0
    # "short" when the expected path runs out, "tight" when only the high-spending path does.
    status: str = "ok"
    short_on: date | None = None
    # The bank keeps this much locked, so end_* and short_on count only what is above it.
    minimum: int = 0


def first_short_day(balance: int, today: date, last: date, daily: float, bills: list[Bill]) -> tuple[int, date | None]:
    day, left, short = today, float(balance), None
    while day <= last:
        left -= daily + sum(bill.amount for bill in bills if bill.due == day)
        if short is None and left < 0:
            short = day
        day += timedelta(days=1)
    return round(left), short


def account_outlook(account: str, balance: int, today: date, cycle_end: date,
                    spend_expected: int, spend_high: int, bills: list[Bill], minimum: int = 0) -> Outlook:
    due = [bill for bill in bills if today <= bill.due <= cycle_end]
    days = max(1, (cycle_end - today).days + 1)
    end_expected, short_expected = first_short_day(balance - minimum, today, cycle_end, spend_expected / days, due)
    end_worst, short_worst = first_short_day(balance - minimum, today, cycle_end, spend_high / days, due)
    status = "short" if short_expected else "tight" if short_worst else "ok"
    return Outlook(account, balance, spend_expected, spend_high, due, end_expected, end_worst,
                   status, short_expected or short_worst, minimum)


def leftover_to_save(budget: int, projected_high: int, days_remaining: int, spending: Outlook | None) -> int:
    """What can leave the spending account near cycle end, counting the costly case and bills still due."""
    if days_remaining > SAVE_WINDOW_DAYS or spending is None:
        return 0
    amount = min(budget - projected_high, spending.end_worst)
    amount = amount // SAVE_ROUND * SAVE_ROUND
    return amount if amount >= MIN_SAVE else 0
