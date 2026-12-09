from collections import defaultdict

from app.models.pocket import Pocket
from app.models.subscription import Subscription


def bill_state(bill: Subscription, account_name: str | None) -> str:
    if not bill.is_active:
        return "inactive"
    if account_name is None or bill.account.strip().casefold() != account_name.strip().casefold():
        return "account_mismatch"
    return "active"


def bills_by_pocket(db, user_id: int, pocket_ids) -> dict[int, list[Subscription]]:
    pocket_ids = list(pocket_ids)
    grouped = defaultdict(list)
    if not pocket_ids:
        return grouped
    for bill in db.query(Subscription).filter(Subscription.user_id == user_id, Subscription.pocket_id.in_(pocket_ids)).order_by(Subscription.id):
        grouped[bill.pocket_id].append(bill)
    return grouped


def bill_target(bills, account_name: str | None) -> int:
    return sum(int(bill.amount) for bill in bills if bill_state(bill, account_name) == "active")


def has_bills(db, pocket_id: int) -> bool:
    return db.query(Subscription.id).filter(Subscription.pocket_id == pocket_id).first() is not None


def sync_bill_target(db, pocket: Pocket | None):
    """Stores the bill total as the pocket target; a pocket that loses its last bill keeps its last target."""
    if pocket is None:
        return
    db.flush()
    bills = db.query(Subscription).filter(Subscription.pocket_id == pocket.id).all()
    if bills:
        pocket.target_amount = bill_target(bills, pocket.account.name if pocket.account else None)
