"""Finds the amount and account a user usually records for a description."""
import statistics
from collections import Counter

from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.transaction import Transaction
from app.services.recurring import series_key

RECENT = 10
MIN_TIMES = 2
# A longer name only stands in for the typed one when most matches agree on it.
PREFIX_SHARE = 0.6
# Above this spread (median absolute deviation over median) there is no "usual" amount, as with marketplaces.
MAX_SPREAD = 0.35


def usual_entry(db: Session, user_id: int, kind: str, description: str) -> dict | None:
    key = series_key(description)
    if len(key) < 3:
        return None
    rows = db.query(Transaction.description, Transaction.amount, Transaction.account).filter(
        Transaction.user_id == user_id, Transaction.type == kind,
        Transaction.description.ilike(f"%{key.split()[0]}%"),
    ).order_by(Transaction.date.desc(), Transaction.id.desc()).limit(500).all()

    keyed = [(series_key(row[0]), row) for row in rows]
    matches = [row for name, row in keyed if name == key]
    longer = Counter(name for name, _ in keyed if name.startswith(key + " "))
    if len(matches) < MIN_TIMES and longer:
        name, count = longer.most_common(1)[0]
        if count / sum(longer.values()) >= PREFIX_SHARE:
            matches = [row for other, row in keyed if other in (key, name)]
    recent = matches[:RECENT]
    if len(recent) < MIN_TIMES:
        return None

    amounts = [int(row[1]) for row in recent]
    middle = statistics.median(amounts)
    amount, repeats = Counter(amounts).most_common(1)[0]
    if not middle or statistics.median(abs(value - middle) for value in amounts) / middle > MAX_SPREAD:
        amount = None
    elif repeats < 2:
        # Prices that drift by a few hundred rupiah read better rounded.
        amount = int(round(middle / 1000) * 1000) or int(middle)
    open_accounts = {name for (name,) in db.query(Account.name).filter(Account.user_id == user_id, Account.is_archived == False)}
    accounts = Counter(row[2] for row in recent if row[2] in open_accounts)
    return {
        "amount": amount,
        "account": accounts.most_common(1)[0][0] if accounts else None,
        "times": len(matches),
    }
