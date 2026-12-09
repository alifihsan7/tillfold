from datetime import date, datetime
import zoneinfo

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.ledger import signed_amount
from app.models.account import Account
from app.models.fund_holding import FundHolding
from app.models.transaction import Transaction

WIB = zoneinfo.ZoneInfo(settings.TIMEZONE)
VALUE_CATEGORY = "Nilai investasi"
MARKER = "fund-value:"


def today() -> date:
    return datetime.now(WIB).date()


def estimated_nav(holding: FundHolding, day: date) -> float:
    days = max((day - holding.nav_date).days, 0)
    return holding.nav * (1 + holding.annual_yield / 100) ** (days / 365)


def not_valuation():
    return or_(Transaction.raw_text.is_(None), ~Transaction.raw_text.like(f"{MARKER}%"))


def current_units(db: Session, holding: FundHolding, account_name: str) -> float:
    """Units entered by the user, plus units bought or sold by ledger rows recorded since then."""
    flows = db.query(Transaction.date, signed_amount()).filter(
        Transaction.user_id == holding.user_id, Transaction.account == account_name,
        Transaction.id > (holding.anchor_tx_id or 0), not_valuation(),
    ).all()
    return holding.units + sum(amount / estimated_nav(holding, day or holding.nav_date) for day, amount in flows if amount)


def holding_view(db: Session, holding: FundHolding, account_name: str, day: date | None = None) -> dict:
    day = day or today()
    nav = estimated_nav(holding, day)
    units = current_units(db, holding, account_name)
    return {
        "name": holding.name, "units": round(units, 4), "nav": holding.nav, "nav_date": holding.nav_date,
        "annual_yield": holding.annual_yield, "estimated_nav": round(nav, 4), "value": round(units * nav),
    }


def sync_holding(db: Session, holding: FundHolding, day: date | None = None) -> int:
    """Books the gap between the fund value and the ledger as one adjustment row per month; returns the gap."""
    day = day or today()
    account = db.get(Account, holding.account_id)
    if account is None or account.is_archived:
        return 0
    marker = f"{MARKER}{day:%Y-%m}"
    row = db.query(Transaction).filter(
        Transaction.user_id == holding.user_id, Transaction.account == account.name, Transaction.raw_text == marker,
    ).with_for_update().first()
    base = db.query(func.coalesce(func.sum(signed_amount()), 0)).filter(
        Transaction.user_id == holding.user_id, Transaction.account == account.name,
        *( [Transaction.id != row.id] if row else [] ),
    ).scalar()
    view = holding_view(db, holding, account.name, day)
    gap = view["value"] - int(base)
    description = f"{holding.name}: {view['units']:,.4f} unit × NAB {view['estimated_nav']:,.4f}"
    if row is None and gap:
        db.add(Transaction(
            user_id=holding.user_id, account=account.name, type="adjustment_in" if gap > 0 else "adjustment_out",
            amount=abs(gap), category=VALUE_CATEGORY, description=description, raw_text=marker, date=day,
        ))
    elif row is not None:
        if gap:
            row.type, row.amount, row.description, row.date = ("adjustment_in" if gap > 0 else "adjustment_out"), abs(gap), description, day
        else:
            db.delete(row)
    return gap


def sync_all(db: Session) -> None:
    for holding in db.query(FundHolding).all():
        sync_holding(db, holding)
    db.commit()


def sync_all_now() -> None:
    from app.db.session import SessionLocal
    db = SessionLocal()
    try:
        sync_all(db)
    finally:
        db.close()
