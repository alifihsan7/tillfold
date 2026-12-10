"""Suggests a spending budget per cycle from what recent closed cycles actually spent."""
import math
import statistics
from dataclasses import dataclass
from datetime import date

MAX_CYCLES = 6
MIN_CYCLES = 3
ROUND_TO = 50_000
# Smaller gaps are noise; the suggestion only shows when it would change the plan noticeably.
MIN_CHANGE = 0.1


@dataclass
class ClosedCycle:
    start: date
    end: date
    budget: int
    spent: int


@dataclass
class BudgetSuggestion:
    amount: int
    current: int
    typical_spent: int
    cycles: int
    over_budget: int


def distinct_cycles(cycles: list[ClosedCycle]) -> list[ClosedCycle]:
    # Two paydays a day apart can open overlapping cycles; keep the newer one of each overlap.
    kept: list[ClosedCycle] = []
    for cycle in sorted(cycles, key=lambda item: item.start, reverse=True):
        if all(cycle.end < other.start or cycle.start > other.end for other in kept):
            kept.append(cycle)
    return kept


def suggest_budget(cycles: list[ClosedCycle], current: int) -> BudgetSuggestion | None:
    recent = distinct_cycles(cycles)[:MAX_CYCLES]
    if len(recent) < MIN_CYCLES or current <= 0:
        return None
    typical = statistics.median(cycle.spent for cycle in recent)
    amount = math.ceil(typical / ROUND_TO) * ROUND_TO
    if abs(amount - current) < current * MIN_CHANGE:
        return None
    return BudgetSuggestion(
        amount=amount,
        current=current,
        typical_spent=round(typical),
        cycles=len(recent),
        over_budget=sum(cycle.spent > cycle.budget for cycle in recent),
    )
