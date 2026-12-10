"""Finds expenses that come back about once a month at about the same amount."""
import re
import statistics
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, timedelta

MIN_GAP, MAX_GAP = 26, 35
AMOUNT_TOLERANCE = 0.15
# A series that skipped its last expected month has probably stopped.
STALE_AFTER = 40


@dataclass
class Suggestion:
    key: str
    name: str
    amount: int
    account: str
    category: str
    billing_day: int
    times: int
    last_date: date
    next_date: date


def series_key(description: str) -> str:
    # Receipt tags and invoice numbers change every month; the merchant name does not.
    text = re.sub(r"\([^)]*\)?|\d+", " ", description.lower())
    return " ".join(re.sub(r"[^\w\s]", " ", text).split())


def find_recurring(rows, bill_names: list[str], today: date) -> list[Suggestion]:
    """rows: (date, amount, description, account, category) for expenses, any order."""
    known = [series_key(name) for name in bill_names]
    groups = defaultdict(list)
    for row in rows:
        key = series_key(row[2])
        if len(key) >= 3:
            groups[key].append(row)

    found = []
    for key, items in groups.items():
        if any(name and (name in key or key in name) for name in known):
            continue
        items.sort(key=lambda row: row[0])
        dates = [row[0] for row in items]
        if len(dates) < 2 or (today - dates[-1]).days > STALE_AFTER:
            continue
        if not all(MIN_GAP <= (later - earlier).days <= MAX_GAP for earlier, later in zip(dates, dates[1:])):
            continue
        amounts = [int(row[1]) for row in items]
        typical = statistics.median(amounts)
        if not typical or any(abs(amount - typical) > typical * AMOUNT_TOLERANCE for amount in amounts):
            continue
        latest = items[-1]
        found.append(Suggestion(
            key=key,
            name=re.sub(r"\s*\([^)]*\)?\s*$", "", latest[2]).strip() or key.title(),
            amount=round(typical),
            account=latest[3],
            category=Counter(row[4] for row in items).most_common(1)[0][0],
            billing_day=latest[0].day,
            times=len(items),
            last_date=latest[0],
            next_date=latest[0] + timedelta(days=round(statistics.mean(
                (later - earlier).days for earlier, later in zip(dates, dates[1:])))),
        ))
    return sorted(found, key=lambda item: item.next_date)
