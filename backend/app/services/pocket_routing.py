from sqlalchemy import event, func, select
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.category import Category
from app.models.pocket import Pocket
from app.models.transaction import Transaction


def owned_active_pocket(db: Session, user_id: int, pocket_id: int):
    return db.query(Pocket).filter(
        Pocket.id == pocket_id, Pocket.user_id == user_id, Pocket.is_active.is_(True),
    ).first()


def category_pocket_query(user_id: int, account: str, category: str):
    """Pocket linked to an expense category, only when it lives under the paying account."""
    return select(Pocket.id).join(Category, Category.pocket_id == Pocket.id).join(
        Account, Account.id == Pocket.account_id,
    ).where(
        Category.user_id == user_id, Category.type == "expense",
        func.lower(Category.name) == category.strip().lower(),
        Pocket.user_id == user_id, Pocket.is_active.is_(True),
        Account.user_id == user_id, func.lower(Account.name) == account.strip().lower(),
    ).limit(1)


@event.listens_for(Transaction, "before_insert")
def route_expense_to_category_pocket(_mapper, connection, tx):
    if tx.pocket_id is not None or tx.type != "expense" or not tx.category or not tx.account or tx.user_id is None:
        return
    tx.pocket_id = connection.execute(category_pocket_query(tx.user_id, tx.account, tx.category)).scalar()
