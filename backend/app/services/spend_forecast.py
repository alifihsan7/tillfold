"""Projects a cycle's spending from this cycle's days so far and the days before it."""
import random
import statistics
from dataclasses import dataclass

HISTORY_DAYS = 60
# All of the history weighs as much as this many days of the cycle's own pace.
PRIOR_DAYS = 7
SIMULATIONS = 400


@dataclass
class Forecast:
    expected: int
    low: int
    high: int


def capped(values: list[int]) -> list[int]:
    # One big purchase already counts once; it should not be repeated for every day left.
    if len(values) < 5:
        return values
    median = statistics.median(values)
    spread = statistics.median(abs(value - median) for value in values) or statistics.mean(values) * 0.5
    ceiling = median + 3 * 1.4826 * spread
    return [min(value, ceiling) for value in values]


def forecast(current: list[int], history: list[int], total_days: int) -> Forecast | None:
    if not current or total_days <= len(current):
        return None
    spent = sum(current)
    left = total_days - len(current)
    own, past = capped(current), capped(history) if history else []
    weight = len(own) / (len(own) + PRIOR_DAYS) if past else 1.0
    rate = weight * statistics.mean(own) + (1 - weight) * (statistics.mean(past) if past else 0)

    # Resampling real days gives a range from how uneven spending actually is.
    rng = random.Random(len(current) * 7919 + spent)
    totals = sorted(
        spent + sum(rng.choice(own) if not past or rng.random() < weight else rng.choice(past) for _ in range(left))
        for _ in range(SIMULATIONS)
    )
    return Forecast(
        expected=round(spent + rate * left),
        low=round(totals[int(SIMULATIONS * 0.1)]),
        high=round(totals[int(SIMULATIONS * 0.9)]),
    )
