"""Guesses a transaction's category from the user's own history with a small Naive Bayes model."""
import math
import re
import time
from collections import Counter, defaultdict
from dataclasses import dataclass, field

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.transaction import Transaction

MIN_CONFIDENCE = 0.8
MIN_EXAMPLES = 5
HISTORY_LIMIT = 3000
# Edited categories leave no trace in count or max id, so a cached model also expires.
CACHE_SECONDS = 300
# Words that say how a purchase happened, not what it was.
STOPWORDS = {"beli", "bayar", "buat", "untuk", "di", "ke", "dan", "yang", "pakai", "pake", "via", "sama", "the", "rp"}
# Catch-all labels teach the model nothing about what a purchase was.
UNINFORMATIVE = {"lainnya", "pemasukan", "saldo awal"}


def features(text: str) -> list[str]:
    # Receipt imports append "(Struk BANK)" or "(Ref: ...)"; that names the source, not the purchase.
    text = re.sub(r"\([^)]*\)?", " ", text.lower())
    words = [word for word in re.findall(r"[a-z]+", text) if len(word) > 1 and word not in STOPWORDS]
    grams = []
    for word in (word for word in words if len(word) >= 4):
        padded = f"^{word}$"
        # Letter triples let "indomart" and "alfamidi" borrow from "indomaret" and "alfamart".
        grams.extend(f"#{padded[i:i + 3]}" for i in range(len(padded) - 2))
    return words + grams


@dataclass
class Model:
    priors: dict[str, float] = field(default_factory=dict)
    counts: dict[str, Counter] = field(default_factory=dict)
    totals: dict[str, int] = field(default_factory=dict)
    vocabulary: set[str] = field(default_factory=set)
    examples: int = 0

    def predict(self, text: str) -> tuple[str, float] | None:
        tokens = [token for token in features(text) if token in self.vocabulary]
        # Nothing in the text was ever seen, so any answer would just be the most common category.
        if not tokens or not self.priors:
            return None
        size = len(self.vocabulary)
        scores = {
            label: math.log(prior) + sum(
                math.log((self.counts[label][token] + 1) / (self.totals[label] + size)) for token in tokens
            )
            for label, prior in self.priors.items()
        }
        best = max(scores.values())
        weights = {label: math.exp(score - best) for label, score in scores.items()}
        label = max(weights, key=weights.get)
        return label, weights[label] / sum(weights.values())


def train(rows: list[tuple[str, str]]) -> Model:
    model = Model()
    labels = Counter()
    counts: dict[str, Counter] = defaultdict(Counter)
    for description, category in rows:
        tokens = features(description)
        if not tokens or category.lower() in UNINFORMATIVE:
            continue
        labels[category] += 1
        counts[category].update(tokens)
        model.vocabulary.update(tokens)
    model.examples = sum(labels.values())
    model.priors = {label: count / model.examples for label, count in labels.items()}
    model.counts = dict(counts)
    model.totals = {label: sum(counter.values()) for label, counter in counts.items()}
    return model


_cache: dict[tuple[int, str], tuple[tuple, float, Model]] = {}


def guess_category(db: Session, user_id: int, kind: str, description: str, allowed: list[str]) -> tuple[str, float] | None:
    if not allowed:
        return None
    stamp = db.query(func.count(Transaction.id), func.max(Transaction.id)).filter(
        Transaction.user_id == user_id, Transaction.type == kind,
    ).one()
    key = (user_id, kind)
    cached = _cache.get(key)
    if cached and cached[0] == tuple(stamp) and time.monotonic() - cached[1] < CACHE_SECONDS:
        model = cached[2]
    else:
        rows = db.query(Transaction.description, Transaction.category).filter(
            Transaction.user_id == user_id, Transaction.type == kind,
            Transaction.description.isnot(None), Transaction.category.isnot(None),
        ).order_by(Transaction.id.desc()).limit(HISTORY_LIMIT).all()
        model = train([(row[0], row[1]) for row in rows])
        _cache[key] = (tuple(stamp), time.monotonic(), model)
    if model.examples < MIN_EXAMPLES:
        return None
    result = model.predict(description)
    if not result or result[0] not in allowed or result[1] < MIN_CONFIDENCE:
        return None
    return result
